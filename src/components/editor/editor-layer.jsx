import { useContext } from "react";
import { EditorContext } from "utils/contexts/editor";

import BackupsModal from "./backups-modal";
import DeleteModal from "./delete-modal";
import EditToggle from "./edit-toggle";
import EditToolbar from "./edit-toolbar";
import GroupsModal from "./groups-modal";
import ItemModal from "./item-modal";
import SettingsModal from "./settings-modal";
import EditorToast from "./toast";

export default function EditorLayer() {
  const { enabled } = useContext(EditorContext);

  if (!enabled) return null;

  return (
    <>
      <EditToggle />
      <EditToolbar />
      <ItemModal />
      <DeleteModal />
      <GroupsModal />
      <SettingsModal />
      <BackupsModal />
      <EditorToast />
    </>
  );
}
