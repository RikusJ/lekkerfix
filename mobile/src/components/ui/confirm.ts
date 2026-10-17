import { Alert, Platform } from "react-native";

// Asks before something that can't be undone. Resolves to true when they
// confirm. A native dialog on the phone, the browser's on the web.
//
//   if (await confirm({ title: "Cancel this request?", message: "Pros won't be able to quote any more.", confirmText: "Cancel request", destructive: true })) { ... }
export function confirm({
  title,
  message,
  confirmText = "OK",
  cancelText = "Cancel",
  destructive = false,
}: {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelText, style: "cancel", onPress: () => resolve(false) },
        { text: confirmText, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

// A short message with an OK button, such as "Link copied".
export function showMessage(title: string, message?: string) {
  if (Platform.OS === "web") {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}
