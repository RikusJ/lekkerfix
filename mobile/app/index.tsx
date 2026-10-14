import { Text } from "react-native";
import { popularServices } from "@shared/search";
import { emptyCatalog } from "@shared/data";
import type { RequestInput } from "@shared/api/contract";
import { requestHref } from "@shared/urls";
const x: Partial<RequestInput> = {};
export default function Index() {
  return <Text>{popularServices(emptyCatalog).length} {requestHref({ service: "plumbing" })} {String(!!x)}</Text>;
}
