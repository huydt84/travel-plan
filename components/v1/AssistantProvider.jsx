"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import MessageArea from "../messages/MessageArea";
import { AssistantContextProvider } from "./AssistantContext";

const AssistantCompanion = dynamic(() => import("./AssistantCompanion"));

// Only admins and trip Leaders can use the assistant, so only they download it.
export default function AssistantProvider({ viewer, children }) {
  const isOwner = Boolean(viewer?.isOwner);
  const disabled = useMemo(() => ({ enabled: false, isOwner, count: 0 }), [isOwner]);
  if (viewer?.isAdmin || viewer?.leadsTrips) return <MessageArea areas={["companion"]}><AssistantCompanion viewer={viewer}>{children}</AssistantCompanion></MessageArea>;
  return <AssistantContextProvider value={disabled}><div>{children}</div></AssistantContextProvider>;
}
