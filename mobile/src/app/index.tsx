import { Redirect } from "expo-router";
import { useApp } from "../state";
import { Button, ErrorBox, Loading, Page } from "../ui";
import { startupRoute } from "../domain";
export default function Index() {
  if (process.env.EXPO_PUBLIC_FRONTEND_PREVIEW === "1") return <Redirect href="/preview" />;
  const a = useApp();
  if (!a.ready) return <Loading />;
  if (a.bootError)
    return (
      <Page title="Ombor">
        <ErrorBox message={a.bootError} />
        <Button title={a.t("retry")} onPress={() => void a.restore()} />
      </Page>
    );
  return <Redirect href={startupRoute(a.session)} />;
}
