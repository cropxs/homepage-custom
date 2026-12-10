import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import classNames from "classnames";
import { useContext, useMemo, useState } from "react";
import { MdClose, MdExpandLess, MdExpandMore, MdInfoOutline } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import IconPicker from "./icon-picker";

const NEW_GROUP_SENTINEL = "__NEW_GROUP__";

function flattenServiceGroupOptions(groups, acc = []) {
  if (!Array.isArray(groups)) return acc;
  for (const g of groups) {
    acc.push({
      key: JSON.stringify(g.path),
      path: g.path,
      label: g.path.join(" / "),
    });
    if (g.groups?.length) {
      flattenServiceGroupOptions(g.groups, acc);
    }
  }
  return acc;
}

function resolveInitialGroupState(modalState, bookmarkGroupOptions, serviceGroupOptions) {
  const init = modalState.initialData || {};
  if (modalState.kind === "bookmark") {
    if (init.group && bookmarkGroupOptions.includes(init.group)) {
      return { selectedGroupKey: init.group, newGroupName: "" };
    }
    if (init.group) {
      return { selectedGroupKey: NEW_GROUP_SENTINEL, newGroupName: init.group };
    }
    if (bookmarkGroupOptions.length > 0) {
      return { selectedGroupKey: bookmarkGroupOptions[0], newGroupName: "" };
    }
    return { selectedGroupKey: NEW_GROUP_SENTINEL, newGroupName: "" };
  }

  const initPath = Array.isArray(init.groupPath) && init.groupPath.length > 0 ? init.groupPath : [];
  const initKey = initPath.length > 0 ? JSON.stringify(initPath) : "";
  const exists = serviceGroupOptions.some((opt) => opt.key === initKey);
  if (initKey && exists) {
    return { selectedGroupKey: initKey, newGroupName: "" };
  }
  if (initPath.length > 0) {
    return { selectedGroupKey: NEW_GROUP_SENTINEL, newGroupName: initPath[0] };
  }
  if (serviceGroupOptions.length > 0) {
    return { selectedGroupKey: serviceGroupOptions[0].key, newGroupName: "" };
  }
  return { selectedGroupKey: NEW_GROUP_SENTINEL, newGroupName: "" };
}

const inputBaseClass =
  "w-full rounded-md border border-theme-300 dark:border-theme-600 bg-white dark:bg-theme-900/80 px-3 py-2 text-sm text-theme-800 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500";

const labelBaseClass = "block text-xs font-medium text-theme-700 dark:text-theme-300 mb-1";

function ItemModalDialog({
  modalState,
  bookmarkGroupOptions,
  serviceGroupOptions,
  closeModal,
  submitBookmark,
  submitService,
  isSaving,
}) {
  const isBookmark = modalState.kind === "bookmark";
  const isEdit = modalState.mode === "edit";
  const init = modalState.initialData || {};
  const initialGroup = resolveInitialGroupState(modalState, bookmarkGroupOptions, serviceGroupOptions);

  const [selectedGroupKey, setSelectedGroupKey] = useState(initialGroup.selectedGroupKey);
  const [newGroupName, setNewGroupName] = useState(initialGroup.newGroupName);
  const [name, setName] = useState(init.name || "");
  const [href, setHref] = useState(init.href || "");
  const [icon, setIcon] = useState(init.icon || "");
  const [abbr, setAbbr] = useState(init.abbr || "");
  const [description, setDescription] = useState(init.description || "");
  const [target, setTarget] = useState(init.target || "");
  const [server, setServer] = useState(init.server || "");
  const [container, setContainer] = useState(init.container || "");
  const [ping, setPing] = useState(init.ping || "");
  const [siteMonitor, setSiteMonitor] = useState(init.siteMonitor || "");
  const [weight, setWeight] = useState(init.weight !== undefined && init.weight !== null ? String(init.weight) : "");
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(init.server || init.container || init.ping || init.siteMonitor || init.target || init.weight),
  );
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(isBookmark ? "请输入书签名称" : "请输入服务名称");
      return;
    }

    if (isBookmark) {
      const finalGroup = selectedGroupKey === NEW_GROUP_SENTINEL ? newGroupName.trim() : selectedGroupKey;
      if (!finalGroup) {
        setErrorMsg("请选择或输入分组名称");
        return;
      }
      if (!href.trim()) {
        setErrorMsg("请输入书签链接地址");
        return;
      }

      const payload = {
        group: finalGroup,
        name: trimmedName,
        href: href.trim(),
        icon: icon.trim(),
        abbr: abbr.trim(),
        description: description.trim(),
        target,
      };
      if (isEdit) {
        payload.originalGroup = init.originalGroup;
        payload.originalName = init.originalName;
        payload.itemIndex = init.itemIndex;
      }

      const result = await submitBookmark(modalState.mode, payload);
      if (!result.ok) {
        setErrorMsg(result.error || "保存失败");
      }
      return;
    }

    let finalGroupPath;
    if (selectedGroupKey === NEW_GROUP_SENTINEL) {
      const trimmedGroup = newGroupName.trim();
      if (!trimmedGroup) {
        setErrorMsg("请输入新分组名称");
        return;
      }
      finalGroupPath = [trimmedGroup];
    } else {
      try {
        finalGroupPath = JSON.parse(selectedGroupKey);
      } catch {
        setErrorMsg("请选择有效的分组");
        return;
      }
    }

    const payload = {
      groupPath: finalGroupPath,
      name: trimmedName,
      href: href.trim(),
      icon: icon.trim(),
      description: description.trim(),
      server: server.trim(),
      container: container.trim(),
      ping: ping.trim(),
      siteMonitor: siteMonitor.trim(),
      target,
      weight: weight.trim(),
    };

    if (isEdit) {
      payload.originalGroupPath = init.originalGroupPath;
      payload.originalName = init.originalName;
      payload.itemIndex = init.itemIndex;
    }

    const result = await submitService(modalState.mode, payload);
    if (!result.ok) {
      setErrorMsg(result.error || "保存失败");
    }
  };

  const titleText = isBookmark
    ? isEdit
      ? "编辑书签"
      : "新增书签"
    : isEdit
      ? "编辑服务卡片"
      : "新增服务卡片";

  return (
    <Dialog open onClose={closeModal} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-lg rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-theme-200 dark:border-theme-700">
              <DialogTitle as="div" className="text-base font-semibold text-theme-800 dark:text-theme-100">
                {titleText}
              </DialogTitle>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                aria-label="关闭弹窗"
                className="p-1 rounded-md text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 transition-colors cursor-pointer"
              >
                <MdClose className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              {!isBookmark && isEdit && init.hasWidget && (
                <div className="flex items-start gap-2 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
                  <MdInfoOutline className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    该服务包含 Widget 配置（
                    {(init.widgetTypes || []).join(", ")}
                    ），保存基本属性时原有 Widget 参数及 YAML 注释将被完整保留。
                  </span>
                </div>
              )}

              <div>
                <label htmlFor="editor-group-select" className={labelBaseClass}>
                  所属分组 <span className="text-rose-500">*</span>
                </label>
                <select
                  id="editor-group-select"
                  value={selectedGroupKey}
                  onChange={(e) => setSelectedGroupKey(e.target.value)}
                  className={inputBaseClass}
                >
                  {isBookmark
                    ? bookmarkGroupOptions.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))
                    : serviceGroupOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                  <option value={NEW_GROUP_SENTINEL}>+ 新建分组...</option>
                </select>

                {selectedGroupKey === NEW_GROUP_SENTINEL && (
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="输入新分组名称，例如：常用工具"
                    className={classNames(inputBaseClass, "mt-2")}
                    autoFocus={!isEdit}
                  />
                )}
              </div>

              <div>
                <label htmlFor="editor-item-name" className={labelBaseClass}>
                  {isBookmark ? "书签名称" : "服务名称"} <span className="text-rose-500">*</span>
                </label>
                <input
                  id="editor-item-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isBookmark ? "例如：GitHub" : "例如：Emby"}
                  className={inputBaseClass}
                  required
                />
              </div>

              <div>
                <label htmlFor="editor-item-href" className={labelBaseClass}>
                  链接地址 (href) {isBookmark && <span className="text-rose-500">*</span>}
                </label>
                <input
                  id="editor-item-href"
                  type="text"
                  value={href}
                  onChange={(e) => setHref(e.target.value)}
                  placeholder="https://example.com 或 http://192.168.x.x:port"
                  className={inputBaseClass}
                  required={isBookmark}
                />
              </div>

              <IconPicker
                value={icon}
                onChange={setIcon}
                href={href}
                fallbackText={abbr || name}
                inputClassName={inputBaseClass}
              />

              <div>
                <label htmlFor="editor-item-desc" className={labelBaseClass}>
                  描述 (description)
                </label>
                <input
                  id="editor-item-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={isBookmark ? "可选，留空时 Homepage 默认显示链接域名" : "可选，显示在服务标题下方"}
                  className={inputBaseClass}
                />
              </div>

              {isBookmark && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="editor-item-abbr" className={labelBaseClass}>
                      缩写 (abbr)
                    </label>
                    <input
                      id="editor-item-abbr"
                      type="text"
                      value={abbr}
                      onChange={(e) => setAbbr(e.target.value)}
                      placeholder="无图标时显示，如 GH"
                      className={inputBaseClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="editor-item-target" className={labelBaseClass}>
                      打开方式 (target)
                    </label>
                    <select
                      id="editor-item-target"
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                      className={inputBaseClass}
                    >
                      <option value="">默认（跟随全局设置）</option>
                      <option value="_blank">新标签页 (_blank)</option>
                      <option value="_self">当前页 (_self)</option>
                      <option value="_top">顶层窗口 (_top)</option>
                    </select>
                  </div>
                </div>
              )}

              {!isBookmark && (
                <div className="border-t border-theme-200 dark:border-theme-700 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced((v) => !v)}
                    className="flex items-center justify-between w-full text-xs font-medium text-theme-600 dark:text-theme-300 hover:text-theme-800 dark:hover:text-theme-100 cursor-pointer"
                  >
                    <span>进阶配置（Docker 联动 / 状态监控 / 排序权重）</span>
                    {showAdvanced ? <MdExpandLess className="w-4 h-4" /> : <MdExpandMore className="w-4 h-4" />}
                  </button>

                  {showAdvanced && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="editor-svc-server" className={labelBaseClass}>
                          Docker Server (server)
                        </label>
                        <input
                          id="editor-svc-server"
                          type="text"
                          value={server}
                          onChange={(e) => setServer(e.target.value)}
                          placeholder="对应 docker.yaml 名称"
                          className={inputBaseClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="editor-svc-container" className={labelBaseClass}>
                          Docker 容器名 (container)
                        </label>
                        <input
                          id="editor-svc-container"
                          type="text"
                          value={container}
                          onChange={(e) => setContainer(e.target.value)}
                          placeholder="例如：emby"
                          className={inputBaseClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="editor-svc-ping" className={labelBaseClass}>
                          Ping 检测地址 (ping)
                        </label>
                        <input
                          id="editor-svc-ping"
                          type="text"
                          value={ping}
                          onChange={(e) => setPing(e.target.value)}
                          placeholder="例如：192.168.1.1 或域名"
                          className={inputBaseClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="editor-svc-sitemonitor" className={labelBaseClass}>
                          站点监控 (siteMonitor)
                        </label>
                        <input
                          id="editor-svc-sitemonitor"
                          type="text"
                          value={siteMonitor}
                          onChange={(e) => setSiteMonitor(e.target.value)}
                          placeholder="http://..."
                          className={inputBaseClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="editor-svc-target" className={labelBaseClass}>
                          打开方式 (target)
                        </label>
                        <select
                          id="editor-svc-target"
                          value={target}
                          onChange={(e) => setTarget(e.target.value)}
                          className={inputBaseClass}
                        >
                          <option value="">默认（跟随全局设置）</option>
                          <option value="_blank">新标签页 (_blank)</option>
                          <option value="_self">当前页 (_self)</option>
                          <option value="_top">顶层窗口 (_top)</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="editor-svc-weight" className={labelBaseClass}>
                          排序权重 (weight)
                        </label>
                        <input
                          id="editor-svc-weight"
                          type="number"
                          step="1"
                          value={weight}
                          onChange={(e) => setWeight(e.target.value)}
                          placeholder="可选整数，越小越靠前"
                          className={inputBaseClass}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-theme-200 dark:border-theme-700">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-md text-xs font-medium text-theme-700 dark:text-theme-200 bg-theme-200/70 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 transition-colors cursor-pointer disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-md text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? "保存中..." : isEdit ? "保存修改" : "确认添加"}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function ItemModal() {
  const { modalState, closeModal, editableConfig, submitBookmark, submitService, isSaving } =
    useContext(EditorContext);

  const bookmarkGroupOptions = useMemo(
    () => (editableConfig?.bookmarks?.groups || []).map((g) => g.name),
    [editableConfig],
  );

  const serviceGroupOptions = useMemo(
    () => flattenServiceGroupOptions(editableConfig?.services?.groups || []),
    [editableConfig],
  );

  if (!modalState) return null;

  const init = modalState.initialData || {};
  const dialogKey = [
    modalState.kind,
    modalState.mode,
    init.originalGroup || (init.originalGroupPath || []).join("/") || init.group || (init.groupPath || []).join("/"),
    init.originalName || "",
    init.itemIndex ?? "new",
    bookmarkGroupOptions.length,
    serviceGroupOptions.length,
  ].join("::");

  return (
    <ItemModalDialog
      key={dialogKey}
      modalState={modalState}
      bookmarkGroupOptions={bookmarkGroupOptions}
      serviceGroupOptions={serviceGroupOptions}
      closeModal={closeModal}
      submitBookmark={submitBookmark}
      submitService={submitService}
      isSaving={isSaving}
    />
  );
}
