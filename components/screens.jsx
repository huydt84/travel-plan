"use client";

import dynamic from "next/dynamic";
import MessageArea from "./messages/MessageArea";

// Entry point of every page. Each screen is its own chunk, so a page that shows
// one of several (a sign-in panel or the tracker) downloads only that one.
const AdminAccessScreen = dynamic(() => import("./AdminAccess"));
const AdminScreen = dynamic(() => import("./AdminApp"));
const AssistantAccessScreen = dynamic(() => import("./v1/AssistantAccess"));
const AssistantManagementScreen = dynamic(() => import("./AssistantManagementApp"));
const AssistantScreen = dynamic(() => import("./v1/AssistantWorkspace"));
const InvitationAdminScreen = dynamic(() => import("./InvitationAdminApp"));
const OfflineTripScreen = dynamic(() => import("./OfflineTrip"));
const PlaceCollectionsScreen = dynamic(() => import("./PlaceCollectionsApp"));
const TripAccessScreen = dynamic(() => import("./TripAccessState"));
const TripRequestAdminScreen = dynamic(() => import("./TripRequestAdminApp"));
const TripRequestScreen = dynamic(() => import("./TripRequestApp"));
const TripTrackerScreen = dynamic(() => import("./TripTracker"));
const UserManagementScreen = dynamic(() => import("./UserManagementApp"));

export function AdminApp(props) {
  const { scope = "admin", viewer } = props;
  if (!viewer?.email || (scope === "admin" && !viewer.isAdmin)) {
    return <MessageArea areas={["access"]}><AdminAccessScreen scope={scope} viewer={viewer} /></MessageArea>;
  }
  return <MessageArea areas={["trip", "admin"]}><AdminScreen {...props} /></MessageArea>;
}

export function AssistantAccess(props) {
  return <MessageArea areas={["access"]}><AssistantAccessScreen {...props} /></MessageArea>;
}

export function AssistantManagementApp(props) {
  return <MessageArea areas={["companion", "access", "assistant", "assistant-admin"]}><AssistantManagementScreen {...props} /></MessageArea>;
}

export function AssistantWorkspace(props) {
  return <MessageArea areas={["companion", "assistant"]}><AssistantScreen {...props} /></MessageArea>;
}

export function InvitationAdminApp(props) {
  return <MessageArea areas={["invitations", "invitations-admin"]}><InvitationAdminScreen {...props} /></MessageArea>;
}

export function OfflineTrip(props) {
  return <MessageArea areas={["trip", "tracker"]}><OfflineTripScreen {...props} /></MessageArea>;
}

export function PlaceCollectionsApp(props) {
  return <MessageArea areas={["collections"]}><PlaceCollectionsScreen {...props} /></MessageArea>;
}

export function TripAccessState(props) {
  return <MessageArea areas={["access"]}><TripAccessScreen {...props} /></MessageArea>;
}

export function TripRequestAdminApp(props) {
  return <MessageArea areas={["requests", "requests-admin"]}><TripRequestAdminScreen {...props} /></MessageArea>;
}

export function TripRequestApp(props) {
  return <MessageArea areas={["invitations", "requests"]}><TripRequestScreen {...props} /></MessageArea>;
}

export function TripTracker(props) {
  return <MessageArea areas={["trip", "tracker"]}><TripTrackerScreen {...props} /></MessageArea>;
}

export function UserManagementApp(props) {
  return <MessageArea areas={["users"]}><UserManagementScreen {...props} /></MessageArea>;
}
