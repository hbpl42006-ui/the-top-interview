import type { Metadata } from "next";
import { ProfilePanel, type StaffProfile } from "@/components/staff/profile-panel";
import { StaffMain, StaffTopbar } from "@/components/staff/staff-topbar";
import { staffGet } from "@/lib/admin/server";

export const metadata: Metadata = { title: "My profile" };

export default async function StaffProfilePage() {
  const profile = await staffGet<StaffProfile>("profile/");

  return (
    <>
      <StaffTopbar title="My profile" />
      <StaffMain>
        <ProfilePanel initial={profile} />
      </StaffMain>
    </>
  );
}
