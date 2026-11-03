// What a sign-up screen shows once the account exists but the phone isn't
// logged in yet: "Check your email" when Supabase first wants the address
// confirmed (the link opens the website), or "Your account is ready" when
// logging in straight away didn't work. Both end with Log in. Used by the
// customer and the business sign-up.
import { View } from "react-native";
import { router } from "expo-router";
import { CircleCheck, MailCheck } from "lucide-react-native";
import { Button, Card, Screen, Text, Title } from "@/components/ui";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

export type SignupDoneState = { kind: "confirm"; email: string } | { kind: "log-in" };

export function SignupDone({ done, account }: { done: SignupDoneState; account: "customer" | "business" }) {
  const confirm = done.kind === "confirm";
  return (
    <Screen
      gap={24}
      testID="signup-done"
      footer={
        <Button size="lg" fullWidth onPress={() => router.replace(businessHref.login)} testID="signup-done-login">
          Log in
        </Button>
      }
    >
      <Card panel style={{ gap: 16 }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 64,
            height: 64,
            borderRadius: radii.card,
            backgroundColor: confirm ? colors.brand100 : colors.successTint,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {confirm ? <MailCheck size={30} color={colors.brand700} /> : <CircleCheck size={30} color={colors.success} />}
        </View>
        {confirm ? (
          <>
            <Title size="2xl">Check your email</Title>
            <Text>
              We've sent a link to{" "}
              <Text weight="bold" selectable>
                {done.email}
              </Text>
              . Open it to confirm your address: it opens the LekkerFix website. Then come back here and log in.
            </Text>
            {account === "customer" ? (
              <Text>When you log in, the requests made on this phone are saved to your account.</Text>
            ) : null}
            <Text color="inkSoft">Nothing there? Check your spam folder.</Text>
          </>
        ) : (
          <>
            <Title size="2xl">Your account is ready</Title>
            <Text>Log in with your email address and password to carry on.</Text>
          </>
        )}
      </Card>
    </Screen>
  );
}
