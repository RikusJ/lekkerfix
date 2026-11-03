// The business's photos (the website's /business/photos): its logo, a
// cover photo and photos of its work, each shrunk on the phone before it's
// sent, with a preview of the card customers see.
import { useState } from "react";
import { Image, View } from "react-native";
import { Stack, router } from "expo-router";
import { ArrowUpRight, Camera, ImagePlus, Images, Lightbulb, Trash2 } from "lucide-react-native";
import type { PhotoInput, PhotosResponse } from "@shared/api/contract";
import type { OwnBusiness } from "@shared/types";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { PhotoStrip } from "@/components/customer/business-photos";
import { addPhotos } from "@/components/customer/photos";
import { Avatar, Button, Card, ErrorView, Heading, LoadingView, Notice, Screen, Text, Title, confirm } from "@/components/ui";
import { api, errorMessage, photoUri } from "@/lib/api";
import { proHref } from "@/lib/routes";
import { colors, radii, shadows } from "@/lib/theme";

type Kind = PhotoInput["kind"];

// Kept a little under the database's limit (600,000 characters).
const MAX_CHARS = 580_000;
const LARGEST: Record<Kind, number> = { logo: 512, cover: 1600, work: 1280 };

export default function PhotosScreen() {
  return <RequireBusiness>{(business) => <Photos business={business} />}</RequireBusiness>;
}

function Photos({ business }: { business: OwnBusiness }) {
  const res = useResource(api.getPhotos);
  // What's being added ("logo", "cover", "work") or removed (its id).
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (res.loading) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title: "Photos" }} />
        <LoadingView />
      </Screen>
    );
  }
  if (!res.data) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title: "Photos" }} />
        <ErrorView error={res.error} onRetry={res.retry} />
      </Screen>
    );
  }

  const photos = res.data;
  const room = photos.maxWork - photos.work.length;

  async function add(kind: Kind, source: "camera" | "library") {
    setError(null);
    setBusy(kind);
    const picked = await addPhotos(source, kind === "work" ? room : 1, { maxChars: MAX_CHARS, largest: LARGEST[kind] });
    if (picked.error) setError(picked.error);
    let latest: PhotosResponse | null = null;
    try {
      // One at a time, in the order picked.
      for (const photo of picked.photos) latest = await api.addPhoto({ kind, photo });
    } catch (e) {
      setError(errorMessage(e));
    }
    if (latest) res.setData(latest);
    setBusy(null);
  }

  async function remove(id: string, what: string) {
    const sure = await confirm({ title: `Remove ${what}?`, message: "Customers won't see it any more.", confirmText: "Remove", destructive: true });
    if (!sure) return;
    setError(null);
    setBusy(id);
    try {
      res.setData(await api.deletePhoto(id));
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(null);
  }

  const working = busy !== null;

  return (
    <Screen refreshing={res.refreshing} onRefresh={res.refresh} gap={24} testID="photos">
      <Stack.Screen options={{ title: "Photos" }} />
      <Title subtitle="Businesses with good photos get chosen more. They show on your card and your page.">Your photos</Title>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <View style={{ gap: 10 }}>
        <Heading size="lg">How customers see you</Heading>
        <View style={[{ borderRadius: radii.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: "hidden" }, shadows.panel]}>
          <PhotoStrip
            business={{ name: business.name, cover: photos.cover?.url ?? null, photos: photos.work.map((p) => p.url) }}
            height={150}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
            <View style={{ marginTop: photos.cover || photos.work.length ? -40 : 0 }}>
              <Avatar name={business.name} color={business.color} logo={photos.logo?.url} size={64} ring={Boolean(photos.cover || photos.work.length)} />
            </View>
            <Text size="lg" weight="bold" style={{ flex: 1 }}>
              {business.name}
            </Text>
          </View>
        </View>
        {business.status === "approved" ? (
          <Button variant="ghost" size="sm" icon={ArrowUpRight} iconPosition="end" onPress={() => router.push(proHref(business.slug))} style={{ marginLeft: -12 }}>
            See your public page
          </Button>
        ) : null}
      </View>

      <Card panel style={{ gap: 14 }} testID="photos-logo">
        <View style={{ gap: 4 }}>
          <Heading size="lg">Your logo</Heading>
          <Text color="inkSoft">Shown next to your name wherever customers see you. A square picture works best.</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Avatar name={business.name} color={business.color} logo={photos.logo?.url} size={88} />
          <View style={{ flex: 1, gap: 8 }}>
            <Button variant="secondary" icon={ImagePlus} onPress={() => void add("logo", "library")} loading={busy === "logo"} loadingText="Uploading…" disabled={working && busy !== "logo"} fullWidth>
              {photos.logo ? "Change logo" : "Add your logo"}
            </Button>
            {photos.logo ? (
              <Button variant="ghost" size="sm" icon={Trash2} onPress={() => void remove(photos.logo!.id, "your logo")} loading={busy === photos.logo.id} disabled={working}>
                Remove
              </Button>
            ) : null}
          </View>
        </View>
      </Card>

      <Card panel style={{ gap: 14 }} testID="photos-cover">
        <View style={{ gap: 4 }}>
          <Heading size="lg">Cover photo</Heading>
          <Text color="inkSoft">The big photo at the top of your card and your page. Your best finished job, in good light.</Text>
        </View>
        {photos.cover ? (
          <Image source={{ uri: photoUri(photos.cover.url) }} accessibilityLabel="Your cover photo" style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radii.input }} resizeMode="cover" />
        ) : (
          <View style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radii.input, backgroundColor: colors.sand, alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Camera size={36} color={colors.inkSoft} />
            <Text color="inkSoft">No cover photo yet</Text>
          </View>
        )}
        <PickButtons
          label={photos.cover ? "Change cover photo" : "Add a cover photo"}
          primary={!photos.cover}
          loading={busy === "cover"}
          disabled={working}
          onPick={(source) => void add("cover", source)}
        />
        {photos.cover ? (
          <Button variant="ghost" size="sm" icon={Trash2} onPress={() => void remove(photos.cover!.id, "your cover photo")} loading={busy === photos.cover.id} disabled={working} style={{ marginLeft: -12 }}>
            Remove
          </Button>
        ) : null}
      </Card>

      <Card panel style={{ gap: 14 }} testID="photos-work">
        <View style={{ gap: 4 }}>
          <Heading size="lg" action={<Text weight="bold" color="inkSoft" tabular>{`${photos.work.length} of ${photos.maxWork}`}</Text>}>
            Photos of your work
          </Heading>
          <Text color="inkSoft">Before and after shots, finished jobs, your van or your team at work.</Text>
        </View>
        {photos.work.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {photos.work.map((p, i) => (
              <View key={p.id} style={{ width: "47%", flexGrow: 1, maxWidth: "50%", gap: 6 }}>
                <Image
                  source={{ uri: photoUri(p.url) }}
                  accessibilityLabel={`Work photo ${i + 1}`}
                  style={{ width: "100%", aspectRatio: 1, borderRadius: radii.input, borderWidth: 1, borderColor: colors.line }}
                  resizeMode="cover"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Trash2}
                  onPress={() => void remove(p.id, `work photo ${i + 1}`)}
                  loading={busy === p.id}
                  disabled={working}
                  fullWidth
                  accessibilityLabel={`Remove work photo ${i + 1}`}
                >
                  Remove
                </Button>
              </View>
            ))}
          </View>
        ) : (
          <Card tone="sand" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Images size={24} color={colors.inkSoft} />
            <Text style={{ flex: 1 }}>No work photos yet. Add a few jobs you&apos;re proud of.</Text>
          </Card>
        )}
        {room > 0 ? (
          <PickButtons label="Add work photos" primary={photos.work.length === 0} loading={busy === "work"} disabled={working} onPick={(source) => void add("work", source)} />
        ) : (
          <Text color="inkSoft">That&apos;s the most you can show. Remove one to add another.</Text>
        )}
      </Card>

      <Notice tone="sand" icon={Lightbulb} title="Tips for great photos">
        {"• Use daylight, and hold your phone sideways.\n• Show the finished job, tidy and clean.\n• Leave out customers' faces, house numbers and number plates."}
      </Notice>
    </Screen>
  );
}

// Choose from the gallery, or take one now.
function PickButtons({
  label,
  primary,
  loading,
  disabled,
  onPick,
}: {
  label: string;
  primary: boolean;
  loading: boolean;
  disabled: boolean;
  onPick: (source: "camera" | "library") => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Button variant={primary ? "primary" : "secondary"} icon={ImagePlus} onPress={() => onPick("library")} loading={loading} loadingText="Uploading…" disabled={disabled && !loading} fullWidth>
        {label}
      </Button>
      <Button variant="ghost" size="sm" icon={Camera} onPress={() => onPick("camera")} disabled={disabled} style={{ alignSelf: "center" }}>
        Or take a photo now
      </Button>
    </View>
  );
}
