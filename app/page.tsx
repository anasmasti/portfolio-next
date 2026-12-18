import type { Metadata } from "next";
import Worlds from "../components/worlds/Worlds";
export const metadata: Metadata = { title: { absolute: "Anas Galaxy" } };
export default function HomePage() {
  return <Worlds />;
}
