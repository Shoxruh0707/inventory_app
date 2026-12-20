package me.ombor.dictation

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import com.sun.jna.Library
import com.sun.jna.Native
import com.sun.jna.Pointer
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream
import org.json.JSONArray

interface TinyAsrLibrary : Library {
  fun tinyasr_load(asr: ByteArray, asrSize: Long, vad: ByteArray, vadSize: Long, error: ByteArray, errorSize: Long): Pointer?
  fun tinyasr_free(model: Pointer)
  fun tinyasr_set_threads(model: Pointer, threads: Int)
  fun tinyasr_session_new(model: Pointer, languages: String, startLanguage: String, clock: Pointer?, beam: Int, lowCpu: Int): Pointer?
  fun tinyasr_session_push(session: Pointer, audio: FloatArray, count: Long): Pointer?
  fun tinyasr_session_finish(session: Pointer): Pointer?
  fun tinyasr_session_free(session: Pointer)
}

class UzbekDictationModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private val worker = Executors.newSingleThreadExecutor()
  private val engine by lazy { Native.load("tinyasr", TinyAsrLibrary::class.java) }
  private var model: Pointer? = null // Owned by the worker.
  private var active: Recording? = null // Owned by the main thread.
  private var destroyed = false

  private enum class Mode { LISTEN, FINISH, CANCEL }

  private class Recording(val id: String, val started: Promise) {
    @Volatile var mode = Mode.LISTEN
    val committed = StringBuilder()
    var partial = ""
  }

  override fun definition() = ModuleDefinition {
    Name("UzbekDictation")
    Events("onDictation")

    AsyncFunction("start") { id: String, promise: Promise ->
      val context = appContext.reactContext?.applicationContext
      if (destroyed || context == null || active != null) {
        promise.reject("DICTATION_UNAVAILABLE", "Voice input is unavailable.", null)
      } else {
        val recording = Recording(id, promise)
        active = recording
        worker.execute { recognize(context, recording) }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") { id: String ->
      active?.takeIf { it.id == id && it.mode == Mode.LISTEN }?.mode = Mode.FINISH
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancel") { id: String ->
      active?.takeIf { it.id == id }?.let(::cancel)
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground { main.post { active?.let(::cancel) } }
    OnDestroy {
      main.post {
        destroyed = true
        active?.let(::cancel)
        worker.execute {
          model?.let(engine::tinyasr_free)
          model = null
        }
        worker.shutdown()
      }
    }
  }

  private fun cancel(recording: Recording) {
    recording.mode = Mode.CANCEL
    recording.started.resolve(false)
    active = null
    publish(recording, "cancelled", "")
  }

  private fun publish(recording: Recording, state: String, text: String, confirmedText: String = "") {
    sendEvent("onDictation", mapOf("id" to recording.id, "state" to state, "text" to text, "confirmedText" to confirmedText))
  }

  private fun loadModel(context: Context): Pointer {
    fun unpack(name: String) = context.assets.open(name).use { asset ->
      GZIPInputStream(asset).use { it.readBytes() }
    }
    val asr = unpack("uz.tzf.gzip")
    val vad = unpack("silero_vad.onnx.gzip")
    val error = ByteArray(512)
    val loaded = checkNotNull(engine.tinyasr_load(asr, asr.size.toLong(), vad, vad.size.toLong(), error, error.size.toLong())) {
      "Unable to load TinyASR: ${Native.toString(error)}"
    }
    return loaded.also {
      model = it
      engine.tinyasr_set_threads(it, 2)
    }
  }

  @SuppressLint("MissingPermission") // The dictation card requests RECORD_AUDIO before start.
  private fun recognize(context: Context, recording: Recording) {
    var microphone: AudioRecord? = null
    var session: Pointer? = null
    var started = false
    try {
      if (recording.mode == Mode.CANCEL) return
      val loaded = model ?: loadModel(context)
      if (recording.mode == Mode.CANCEL) return
      val language = "uz-Latn"
      val recognizer = checkNotNull(engine.tinyasr_session_new(loaded, language, language, null, 1, 0))
      session = recognizer
      val sampleRate = 16000
      val channel = AudioFormat.CHANNEL_IN_MONO
      val encoding = AudioFormat.ENCODING_PCM_16BIT
      val minimum = AudioRecord.getMinBufferSize(sampleRate, channel, encoding)
      check(minimum > 0) { "16 kHz mono recording is unavailable." }
      val recorder = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, sampleRate, channel, encoding, maxOf(minimum, sampleRate * 2))
      microphone = recorder
      check(recorder.state == AudioRecord.STATE_INITIALIZED) { "Unable to initialize the microphone." }
      if (recording.mode == Mode.CANCEL) return
      recorder.startRecording()
      check(recorder.recordingState == AudioRecord.RECORDSTATE_RECORDING) { "Unable to start the microphone." }
      started = true
      main.post { if (active === recording) recording.started.resolve(true) }

      val pcm = ShortArray(1600)
      val audio = FloatArray(pcm.size)
      var lastText = ""
      var lastConfirmedText = ""
      while (recording.mode == Mode.LISTEN) {
        val count = recorder.read(pcm, 0, pcm.size)
        if (recording.mode == Mode.CANCEL) return
        check(count >= 0) { "Microphone read error: $count" }
        if (count == 0) continue
        for (index in 0 until count) audio[index] = pcm[index] / 32768f
        consume(recording, engine.tinyasr_session_push(recognizer, audio, count.toLong()))
        val committed = recording.committed.toString()
        val confirmedText = committed.trim()
        val text = (committed + recording.partial).trim()
        if (text != lastText || confirmedText != lastConfirmedText) {
          lastText = text
          lastConfirmedText = confirmedText
          main.post { if (active === recording) publish(recording, "partial", text, confirmedText) }
        }
      }
      recorder.stop()
      if (recording.mode == Mode.CANCEL) return
      consume(recording, engine.tinyasr_session_finish(recognizer))
      val text = recording.committed.toString().trim()
      main.post {
        if (active === recording) {
          active = null
          publish(recording, "final", text)
        }
      }
    } catch (error: Exception) {
      failed(recording, started, error)
    } catch (error: LinkageError) {
      failed(recording, started, error)
    } finally {
      microphone?.release()
      session?.let(engine::tinyasr_session_free)
    }
  }

  private fun failed(recording: Recording, started: Boolean, error: Throwable) {
    main.post {
      if (active !== recording) return@post
      active = null
      if (started) publish(recording, "error", "")
      else recording.started.reject("DICTATION_START", "Unable to start offline voice input.", error)
    }
  }

  private fun consume(recording: Recording, result: Pointer?) {
    if (result == null) return
    val events = JSONArray(result.getString(0, "UTF-8"))
    for (index in 0 until events.length()) {
      val event = events.getJSONObject(index)
      when (event.getString("type")) {
        "commit" -> {
          appendWords(recording.committed, event.optJSONArray("words"))
          recording.partial = ""
        }
        "partial" -> recording.partial = buildString {
          if (recording.committed.isNotEmpty()) append(' ')
          appendWords(this, event.optJSONArray("open"))
          appendWords(this, event.optJSONArray("tail"))
        }
      }
    }
  }

  private fun appendWords(text: StringBuilder, words: JSONArray?) {
    if (words == null) return
    for (index in 0 until words.length()) {
      val word = words.getJSONObject(index)
      if (text.isNotEmpty() && !text.last().isWhitespace() && !word.optBoolean("join")) text.append(' ')
      text.append(word.getString("text"))
    }
  }
}
