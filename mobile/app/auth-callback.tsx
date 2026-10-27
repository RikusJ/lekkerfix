// Google sends the browser tab back to lekkerfix://auth-callback. The tab's
// own promise (useAuth().signInWithGoogle) handles the sign-in; this screen
// only steps back to where it started, if the link opened it.
import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { colors } from "@/lib/theme";

export default function AuthCallbackScreen() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, []);
  return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
}
