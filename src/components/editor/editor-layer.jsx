import { useContext } from "react";
import { EditorContext } from "utils/contexts/editor";

import AddGroupModal from "./add-group-modal";
import BackupsModal from "./backups-modal";
import DeleteModal from "./delete-modal";
import GroupSettingsModal from "./group-settings-modal";
import GroupsModal from "./groups-modal";
import ItemModal from "./item-modal";
import SettingsModal from "./settings-modal";
import EditorToast from "./toast";

export default function EditorLayer() {
  const { enabled } = useContext(EditorContext);

  if (!enabled) return null;

  return (
    <>
      <ItemModal />
      <DeleteModal />
      <AddGroupModal />
      <GroupSettingsModal />
      <GroupsModal />
      <SettingsModal />
      <BackupsModal />
      <EditorToast />
    </>
  );
}
