package me.ombor.dictation

import android.content.Context
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors
import java.util.zip.ZipInputStream

class UzbekDictationModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private val loader = Executors.newSingleThreadExecutor()
  private var model: Model? = null
  private var loading = false
  private var destroyed = false
  private var active: Recording? = null

  private class Recording(val id: String, val started: Promise) {
    val parts = mutableListOf<String>()
    var recognizer: Recognizer? = null
    var service: SpeechService? = null
    var timeout: Runnable? = null
    var stopping = false
  }

  override fun definition() = ModuleDefinition {
    Name("UzbekDictation")
    Events("onDictation")

    AsyncFunction("start") { id: String, promise: Promise ->
      val context = appContext.reactContext?.applicationContext
      if (destroyed || context == null || active != null) {
        promise.reject("DICTATION_UNAVAILABLE", "Voice input is unavailable.", null)
      } else {
        active = Recording(id, promise)
        val loaded = model
        if (loaded != null) {
          listen(loaded)
        } else if (!loading) {
          loading = true
          loader.execute {
            val result = runCatching { Model(unpackModel(context).absolutePath) }
            main.post {
              loading = false
              result.onSuccess {
                if (destroyed) it.close()
                else {
                  model = it
                  listen(it)
                }
              }.onFailure { error ->
                active?.let { recording ->
                  recording.started.reject("DICTATION_MODEL", "Unable to load the Uzbek speech model.", error)
                  release(recording)
                }
              }
            }
          }
        }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") { id: String ->
      active?.takeIf { it.id == id }?.let(::stop)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancel") { id: String ->
      active?.takeIf { it.id == id }?.let(::cancel)
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground { main.post { active?.let(::cancel) } }
    OnDestroy {
      main.post {
        destroyed = true
        active?.let(::cancel)
        model?.close()
        model = null
        loader.shutdown()
      }
    }
  }

  private fun listen(model: Model) {
    val recording = active ?: return
    try {
      val sampleRate = 16000f
      val recognizer = Recognizer(model, sampleRate)
      recording.recognizer = recognizer
      val service = SpeechService(recognizer, sampleRate)
      recording.service = service
      check(service.startListening(object : RecognitionListener {
        override fun onPartialResult(json: String) = publish(recording, "partial", read(json, "partial"))
        override fun onResult(json: String) {
          append(recording, read(json, "text"))
          publish(recording, "partial")
        }
        override fun onFinalResult(json: String) {
          append(recording, read(json, "text"))
          publish(recording, "final")
          release(recording)
        }
        override fun onError(error: Exception) {
          publish(recording, "error")
          release(recording)
        }
        override fun onTimeout() = stop(recording)
      }))
      recording.started.resolve(true)
    } catch (error: Exception) {
      recording.started.reject("DICTATION_MIC", "Unable to start the microphone.", error)
      release(recording)
    }
  }

  private fun read(json: String, key: String): String =
    runCatching { JSONObject(json).optString(key).trim() }.getOrDefault("")

  private fun append(recording: Recording, text: String) {
    if (text.isNotBlank()) recording.parts.add(text)
  }

  private fun publish(recording: Recording, state: String, partial: String = "") {
    if (active !== recording) return
    val text = (recording.parts + partial).filter(String::isNotBlank).joinToString(" ")
    sendEvent("onDictation", mapOf("id" to recording.id, "state" to state, "text" to text, "confirmedText" to recording.parts.joinToString(" ")))
  }

  private fun stop(recording: Recording) {
    if (active !== recording || recording.stopping) return
    recording.stopping = true
    recording.service?.stop()
  }

  private fun cancel(recording: Recording) {
    publish(recording, "cancelled")
    if (recording.service == null) recording.started.resolve(false)
    release(recording)
  }

  private fun release(recording: Recording) {
    if (active !== recording) return
    active = null
    recording.timeout?.let(main::removeCallbacks)
    recording.service?.cancel()
    recording.service?.shutdown()
    recording.recognizer?.close()
  }

  private fun unpackModel(context: Context): File {
    val name = "vosk-model-small-uz-0.22"
    val root = File(context.noBackupFilesDir, "dictation")
    val target = File(root, name)
    val marker = File(target, ".complete")
    if (marker.isFile) return target
    val prefix = target.canonicalPath + File.separator
    ZipInputStream(context.assets.open("$name.zip").buffered()).use { zip ->
      while (true) {
        val entry = zip.nextEntry ?: break
        val destination = File(root, entry.name).canonicalFile
        if (destination != target.canonicalFile && !destination.path.startsWith(prefix)) {
          throw IOException("Unexpected Uzbek model archive entry")
        }
        if (entry.isDirectory) destination.mkdirs()
        else {
          destination.parentFile?.mkdirs()
          destination.outputStream().buffered().use { zip.copyTo(it) }
        }
        zip.closeEntry()
      }
    }
    check(File(target, "am/final.mdl").isFile)
    marker.createNewFile()
    return target
  }
}
