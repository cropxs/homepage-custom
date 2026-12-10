import classNames from "classnames";
import BokehCanvas from "components/appearance/bokeh-canvas";
import AccessLogin from "components/auth/access-login";
import BookmarksGroup from "components/bookmarks/group";
import EditToggle from "components/editor/edit-toggle";
import EditorLayer from "components/editor/editor-layer";
import TopEditConsole from "components/editor/top-edit-console";
import ErrorBoundary from "components/errorboundry";
import QuickLaunch from "components/quicklaunch";
import ServicesGroup from "components/services/group";
import Tab, { slugifyAndEncode } from "components/tab";
import Revalidate from "components/toggles/revalidate";
import Widget from "components/widgets/widget";
import { useTranslation } from "next-i18next/pages";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import dynamic from "next/dynamic";
import Head from "next/head";
import { useRouter } from "next/router";
import Script from "next/script";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BiError } from "react-icons/bi";
import useSWR, { SWRConfig } from "swr";
import { ColorContext } from "utils/contexts/color";
import { EditorContext, EditorProvider } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";
import { TabContext } from "utils/contexts/tab";
import { ThemeContext } from "utils/contexts/theme";

import { applyAppearanceToDocument } from "utils/appearance";
import { withPageAuth } from "utils/auth";
import { getSettings } from "utils/config/config";
import { getDashboardData } from "utils/config/dashboard";
import { getWebSessionDays, isWebAccessPasswordEnabled, isWebEditEnabled } from "utils/env";
import useWindowFocus from "utils/hooks/window-focus";
import normalizeLanguage from "utils/language";
import themes from "utils/styles/themes";
import { isWebAccessAuthorized } from "utils/web-auth";

const ThemeToggle = dynamic(() => import("components/toggles/theme"), {
  ssr: false,
});

const ColorToggle = dynamic(() => import("components/toggles/color"), {
  ssr: false,
});

const SignOut = dynamic(() => import("components/toggles/signout"), {
  ssr: false,
});

const Version = dynamic(() => import("components/version"), {
  ssr: false,
});

const rightAlignedWidgets = ["weatherapi", "openweathermap", "weather", "openmeteo", "search", "datetime"];

const PUBLIC_LOGIN_SETTING_KEYS = ["theme", "color", "title", "background", "backgroundOpacity", "font", "language"];

export const getServerSideProps = withPageAuth(async (context) => {
  const passwordEnabled = isWebAccessPasswordEnabled();
  if (passwordEnabled) {
    context.res?.setHeader?.("Cache-Control", "private, no-store");
    const authorized = await isWebAccessAuthorized(context.req);
    if (!authorized) {
      let fullSettings = {};
      try {
        fullSettings = getSettings() || {};
      } catch {
        fullSettings = {};
      }
      const publicSettings = Object.fromEntries(
        PUBLIC_LOGIN_SETTING_KEYS.filter((k) => Object.prototype.hasOwnProperty.call(fullSettings, k)).map((k) => [
          k,
          fullSettings[k],
        ]),
      );
      const language = normalizeLanguage(publicSettings.language);
      return {
        props: {
          webAuthRequired: true,
          webAccessPasswordEnabled: true,
          webEditEnabled: false,
          sessionDays: getWebSessionDays(),
          initialSettings: publicSettings,
          fallback: {},
          ...(await serverSideTranslations(language)),
        },
      };
    }
  }

  return {
    props: {
      ...(await getDashboardData()),
      webAuthRequired: false,
      webAccessPasswordEnabled: passwordEnabled,
      webEditEnabled: isWebEditEnabled(),
      sessionDays: getWebSessionDays(),
    },
  };
});

function Index({ initialSettings, fallback, webEditEnabled = false, webAccessPasswordEnabled = false }) {
  const windowFocused = useWindowFocus();
  const [stale, setStale] = useState(false);
  const { data: errorsData } = useSWR("/api/validate");
  const { error: validateError } = errorsData || {};

  const handleHashData = useCallback((hashData) => {
    if (typeof window === "undefined" || !hashData?.hash) return;

    const previousHash = localStorage.getItem("hash");

    if (!previousHash) {
      localStorage.setItem("hash", hashData.hash);
    }

    if (previousHash && previousHash !== hashData.hash) {
      setStale(true);
      localStorage.setItem("hash", hashData.hash);

      fetch("/api/revalidate").then((res) => {
        if (res.ok) {
          window.location.reload();
        }
      });
    }
  }, []);

  const { mutate: mutateHash } = useSWR("/api/hash", { onSuccess: handleHashData });

  useEffect(() => {
    if (windowFocused) {
      mutateHash();
    }
  }, [windowFocused, mutateHash]);

  if (validateError) {
    return (
      <div className="w-full h-screen container m-auto justify-center p-10 pointer-events-none">
        <div className="flex flex-col">
          <div className="basis-1/2 bg-theme-500 dark:bg-theme-600 text-theme-600 dark:text-theme-300 m-2 rounded-md font-mono shadow-md border-4 border-transparent">
            <div className="bg-rose-200 text-rose-800 dark:text-rose-200 dark:bg-rose-800 p-2 rounded-md font-bold">
              <BiError className="float-right w-6 h-6" />
              Error
            </div>
            <div className="p-2 text-theme-100 dark:text-theme-200">
              <pre className="opacity-50 font-bold pb-2">{validateError}</pre>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stale) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-24 h-24 border-2 border-theme-400 border-solid rounded-full animate-spin border-t-transparent" />
      </div>
    );
  }

  if (errorsData && errorsData.length > 0) {
    return (
      <div className="w-full h-screen container m-auto justify-center p-10 pointer-events-none">
        <div className="flex flex-col">
          {errorsData.map((error, i) => (
            <div
              className="basis-1/2 bg-theme-500 dark:bg-theme-600 text-theme-600 dark:text-theme-300 m-2 rounded-md font-mono shadow-md border-4 border-transparent"
              key={i}
            >
              <div className="bg-amber-200 text-amber-800 dark:text-amber-200 dark:bg-amber-800 p-2 rounded-md font-bold">
                <BiError className="float-right w-6 h-6" />
                {error.name} - {error.config}
              </div>
              <div className="p-2 text-theme-100 dark:text-theme-200">
                <pre className="opacity-50 font-bold pb-2">
                  Reason: &quot;{error.reason}&quot; at line {error.mark?.line}
                </pre>
                <pre className="font-italic">Check logs for details.</pre>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <SWRConfig value={{ fallback, fetcher: (resource, init) => fetch(resource, init).then((res) => res.json()) }}>
      <ErrorBoundary>
        <Home
          initialSettings={initialSettings}
          webEditEnabled={webEditEnabled}
          webAccessPasswordEnabled={webAccessPasswordEnabled}
          mutateHash={mutateHash}
        />
      </ErrorBoundary>
    </SWRConfig>
  );
}

const headerStyles = {
  boxed:
    "m-5 mb-0 sm:m-9 sm:mb-0 rounded-md shadow-md shadow-theme-900/10 dark:shadow-theme-900/20 bg-theme-100/20 dark:bg-white/5 p-3",
  underlined: "m-5 mb-0 sm:m-9 sm:mb-1 border-b-2 pb-4 border-theme-800 dark:border-theme-200/50",
  clean: "m-5 mb-0 sm:m-9 sm:mb-0",
  boxedWidgets: "m-5 mb-0 sm:m-9 sm:mb-0 sm:mt-1",
};

function getAllServices(services) {
  function getServices(group) {
    let nestedServices = [...group.services];
    if (group.groups.length > 0) {
      nestedServices = [...nestedServices, ...group.groups.map(getServices).flat()];
    }
    return nestedServices;
  }

  return [...services.map(getServices).flat()];
}

function Home({ initialSettings, webEditEnabled = false, webAccessPasswordEnabled = false, mutateHash }) {
  const { data: services, mutate: mutateServices } = useSWR("/api/services");
  const { data: bookmarks, mutate: mutateBookmarks } = useSWR("/api/bookmarks");
  const { data: widgets } = useSWR("/api/widgets");

  return (
    <EditorProvider
      enabled={webEditEnabled}
      webAccessPasswordEnabled={webAccessPasswordEnabled}
      initialSettings={initialSettings}
      mutateBookmarks={mutateBookmarks}
      mutateServices={mutateServices}
      mutateHash={mutateHash}
    >
      <HomeContent
        initialSettings={initialSettings}
        services={services}
        bookmarks={bookmarks}
        widgets={widgets}
      />
    </EditorProvider>
  );
}

function HomeContent({ initialSettings, services, bookmarks, widgets }) {
  const { i18n } = useTranslation();
  const { theme, setTheme } = useContext(ThemeContext);
  const { color, setColor } = useContext(ColorContext);
  const { settings, setSettings } = useContext(SettingsContext);
  const { activeTab, setActiveTab } = useContext(TabContext);
  const { editMode, isModalOpen } = useContext(EditorContext);
  const { asPath } = useRouter();

  useEffect(() => {
    setSettings(initialSettings);
  }, [initialSettings, setSettings]);

  const servicesAndBookmarks = [...bookmarks.map((bg) => bg.bookmarks).flat(), ...getAllServices(services)].filter(
    (i) => i?.href,
  );

  useEffect(() => {
    const language = normalizeLanguage(settings.language);
    if (language) {
      i18n.changeLanguage(language);
    }

    if (settings.theme && theme !== settings.theme) {
      setTheme(settings.theme);
    }

    if (settings.color && color !== settings.color) {
      setColor(settings.color);
    }
  }, [i18n, settings, color, setColor, theme, setTheme]);

  const [searching, setSearching] = useState(false);
  const [searchString, setSearchString] = useState("");
  const headerStyle = settings?.headerStyle || "underlined";
  const quicklaunchDisabled = settings?.quicklaunch?.disabled === true;

  useEffect(() => {
    if (quicklaunchDisabled || editMode || isModalOpen) return undefined;

    function handleKeyDown(e) {
      if (e.target.tagName === "BODY" || e.target.id === "inner_wrapper") {
        if (
          (e.key.length === 1 &&
            e.key.match(/(\w|\s|[à-ü]|[À-Ü]|[\w\u0430-\u044f])/gi) &&
            !(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)) ||
          // accented characters and the bang may require modifier keys
          e.key.match(/([à-ü]|[À-Ü]|!)/g) ||
          (e.key === "v" && (e.ctrlKey || e.metaKey))
        ) {
          if (e.key.length === 1 && !(e.key === "v" && (e.ctrlKey || e.metaKey))) {
            e.preventDefault();
            // whitespace opens the search but shouldn't be in it
            if (e.key.trim()) {
              setSearchString((currentSearchString) => currentSearchString + e.key);
            }
          }
          setSearching(true);
        } else if (e.key === "Escape") {
          setSearchString("");
          setSearching(false);
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return function cleanup() {
      document.removeEventListener("keydown", handleKeyDown);
    };
  });

  const tabs = useMemo(
    () => [
      ...new Set(
        Object.keys(settings.layout ?? {})
          .map((groupName) => settings.layout[groupName]?.tab?.toString())
          .filter((group) => group),
      ),
    ],
    [settings.layout],
  );

  useEffect(() => {
    if (!activeTab) {
      const initialTab = asPath.substring(asPath.indexOf("#") + 1);
      setActiveTab(initialTab === "/" ? slugifyAndEncode(tabs["0"]) : initialTab);
    }
  });

  const servicesAndBookmarksGroups = useMemo(() => {
    const tabGroupFilter = (g) => g && [activeTab, ""].includes(slugifyAndEncode(settings.layout?.[g.name]?.tab));
    const undefinedGroupFilter = (g) => settings.layout?.[g.name] === undefined;

    const layoutGroups = Object.keys(settings.layout ?? {})
      .map((groupName) => services?.find((g) => g.name === groupName) ?? bookmarks?.find((b) => b.name === groupName))
      .filter(tabGroupFilter);

    if (!settings.layout && JSON.stringify(settings.layout) !== JSON.stringify(initialSettings.layout)) {
      // wait for settings to populate (if different from initial settings), otherwise all the widgets will be requested initially even if we are on a single tab
      return <div />;
    }

    const serviceGroups = services?.filter(tabGroupFilter).filter(undefinedGroupFilter);
    const bookmarkGroups = bookmarks.filter(tabGroupFilter).filter(undefinedGroupFilter);

    return (
      <>
        {tabs.length > 0 && (
          <div key="tabs" id="tabs" className="m-5 sm:m-9 sm:mt-4 sm:mb-0">
            <ul
              className={classNames(
                "sm:flex rounded-md bg-theme-100/20 dark:bg-white/5",
                settings.cardBlur !== undefined &&
                  `backdrop-blur${settings.cardBlur.length ? "-" : ""}${settings.cardBlur}`,
              )}
              id="myTab"
              data-tabs-toggle="#myTabContent"
              role="tablist"
            >
              {tabs.map((tab) => (
                <Tab key={tab} tab={tab} />
              ))}
            </ul>
          </div>
        )}
        {layoutGroups.length > 0 && (
          <div key="layoutGroups" id="layout-groups" className="flex flex-wrap m-4 sm:m-8 sm:mt-4 items-start mb-2">
            {layoutGroups.map((group) =>
              group.services ? (
                <ServicesGroup
                  key={group.name}
                  group={group}
                  layout={settings.layout?.[group.name]}
                  maxGroupColumns={settings.fiveColumns ? 5 : settings.maxGroupColumns}
                  disableCollapse={settings.disableCollapse}
                  useEqualHeights={settings.useEqualHeights}
                  groupsInitiallyCollapsed={settings.groupsInitiallyCollapsed}
                />
              ) : (
                <BookmarksGroup
                  key={group.name}
                  bookmarks={group}
                  layout={settings.layout?.[group.name]}
                  disableCollapse={settings.disableCollapse}
                  maxGroupColumns={settings.maxBookmarkGroupColumns ?? settings.maxGroupColumns}
                  groupsInitiallyCollapsed={settings.groupsInitiallyCollapsed}
                  bookmarksStyle={settings.bookmarksStyle}
                />
              ),
            )}
          </div>
        )}
        {serviceGroups?.length > 0 && (
          <div key="services" id="services" className="flex flex-wrap m-4 sm:m-8 sm:mt-4 items-start mb-2">
            {serviceGroups.map((group) => (
              <ServicesGroup
                key={group.name}
                group={group}
                layout={settings.layout?.[group.name]}
                maxGroupColumns={settings.fiveColumns ? 5 : settings.maxGroupColumns}
                disableCollapse={settings.disableCollapse}
                groupsInitiallyCollapsed={settings.groupsInitiallyCollapsed}
              />
            ))}
          </div>
        )}
        {bookmarkGroups?.length > 0 && (
          <div key="bookmarks" id="bookmarks" className="flex flex-wrap m-4 sm:m-8 sm:mt-4 items-start mb-2">
            {bookmarkGroups.map((group) => (
              <BookmarksGroup
                key={group.name}
                bookmarks={group}
                layout={settings.layout?.[group.name]}
                disableCollapse={settings.disableCollapse}
                maxGroupColumns={settings.maxBookmarkGroupColumns ?? settings.maxGroupColumns}
                groupsInitiallyCollapsed={settings.groupsInitiallyCollapsed}
                bookmarksStyle={settings.bookmarksStyle}
              />
            ))}
          </div>
        )}
      </>
    );
  }, [
    tabs,
    activeTab,
    services,
    bookmarks,
    settings.layout,
    settings.fiveColumns,
    settings.maxGroupColumns,
    settings.maxBookmarkGroupColumns,
    settings.disableCollapse,
    settings.useEqualHeights,
    settings.cardBlur,
    settings.groupsInitiallyCollapsed,
    settings.bookmarksStyle,
    initialSettings.layout,
  ]);

  return (
    <>
      <Head>
        <title>{initialSettings.title || "Homepage"}</title>
        <meta
          name="description"
          content={
            initialSettings.description ||
            "A highly customizable homepage (or startpage / application dashboard) with Docker and service API integrations."
          }
        />
        {settings.disableIndexing && <meta name="robots" content="noindex, nofollow" />}
        {settings.base && <base href={settings.base} />}
        {/* from props, not context so its set before running JS */}
        {initialSettings.favicon ? (
          <>
            <link rel="icon" href={initialSettings.favicon} />
            <link rel="apple-touch-icon" sizes="180x180" href={initialSettings.favicon} />
          </>
        ) : (
          <>
            <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=4" />
            <link rel="shortcut icon" href="/homepage.ico" />
            <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=4" />
            <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=4" />
            <link rel="mask-icon" href="/safari-pinned-tab.svg?v=4" color="#1e9cd7" />
          </>
        )}
        <meta name="msapplication-TileColor" content={themes[settings.color || "slate"][settings.theme || "dark"]} />
        <meta name="theme-color" content={themes[settings.color || "slate"][settings.theme || "dark"]} />
        <meta name="color-scheme" content="dark light"></meta>
      </Head>

      <Script src="/api/config/custom.js" />

      <div
        className={classNames(
          settings.fullWidth ? "" : "container",
          "relative m-auto flex flex-col justify-start z-10 h-full min-h-screen",
        )}
      >
        {!quicklaunchDisabled && (
          <QuickLaunch
            servicesAndBookmarks={servicesAndBookmarks}
            searchString={searchString}
            setSearchString={setSearchString}
            isOpen={searching}
            setSearching={setSearching}
          />
        )}
        <div
          id="information-widgets"
          className={classNames(
            "flex flex-row flex-wrap justify-between z-20",
            headerStyles[headerStyle],
            settings.cardBlur !== undefined &&
              headerStyle === "boxed" &&
              `backdrop-blur${settings.cardBlur.length ? "-" : ""}${settings.cardBlur}`,
          )}
        >
          <div id="widgets-wrap" className={classNames("flex flex-row w-full flex-wrap justify-between gap-x-2")}>
            {widgets && (
              <>
                {widgets
                  .filter((widget) => !rightAlignedWidgets.includes(widget.type))
                  .map((widget, i) => (
                    <Widget
                      key={i}
                      widget={widget}
                      style={{ header: headerStyle, isRightAligned: false, cardBlur: settings.cardBlur }}
                    />
                  ))}

                <div
                  id="information-widgets-right"
                  className={classNames(
                    "m-auto flex flex-wrap grow sm:basis-auto justify-between md:justify-end",
                    "m-auto flex flex-wrap grow sm:basis-auto justify-between md:justify-end gap-x-2",
                  )}
                >
                  {widgets
                    .filter((widget) => rightAlignedWidgets.includes(widget.type))
                    .map((widget, i) => (
                      <Widget
                        key={i}
                        widget={widget}
                        style={{ header: headerStyle, isRightAligned: true, cardBlur: settings.cardBlur }}
                      />
                    ))}
                </div>
              </>
            )}
          </div>
        </div>

        <TopEditConsole />

        {servicesAndBookmarksGroups}

        <EditToggle />

        <div id="footer" className="flex flex-col mt-auto p-8 w-full">
          <div id="style" className="flex w-full justify-end">
            {!settings?.color && <ColorToggle />}
            <Revalidate />
            <SignOut />
            {!settings.theme && <ThemeToggle />}
          </div>

          <div id="version" className="flex mt-4 w-full justify-end">
            {!settings.hideVersion && <Version disableUpdateCheck={settings.disableUpdateCheck} />}
          </div>
        </div>
      </div>

      <BokehCanvas initialCustom={initialSettings?.custom} />
      <EditorLayer />
    </>
  );
}

export default function Wrapper({
  initialSettings,
  fallback,
  webEditEnabled = false,
  webAccessPasswordEnabled = false,
  webAuthRequired = false,
  sessionDays = 365,
}) {
  const { theme } = useContext(ThemeContext);
  const { color } = useContext(ColorContext);
  const { settings } = useContext(SettingsContext);
  const effectiveSettings =
    settings && Object.keys(settings).length > 0 ? { ...initialSettings, ...settings } : initialSettings;
  let backgroundImage = "";
  let opacity = effectiveSettings?.backgroundOpacity ?? 0;
  let backgroundBlur = false;
  let backgroundSaturate = false;
  let backgroundBrightness = false;
  if (effectiveSettings?.background) {
    const bg = effectiveSettings.background;
    if (typeof bg === "object") {
      backgroundImage = bg.image || "";
      if (bg.opacity !== undefined) {
        opacity = 1 - bg.opacity / 100;
      }
      backgroundBlur = bg.blur !== undefined;
      backgroundSaturate = bg.saturate !== undefined;
      backgroundBrightness = bg.brightness !== undefined;
    } else {
      backgroundImage = bg;
    }
  }

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    html.classList.remove("dark", "scheme-dark", "scheme-light", "font-plex", "font-plex-data");
    if (effectiveSettings?.font === "plex") html.classList.add("font-plex");
    if (effectiveSettings?.font === "plexData") html.classList.add("font-plex-data");
    const activeTheme = webAuthRequired ? effectiveSettings?.theme || theme || "dark" : theme;
    html.classList.toggle("dark", activeTheme === "dark");
    html.classList.add(activeTheme === "dark" ? "scheme-dark" : "scheme-light");

    const desiredThemeClass = `theme-${color || effectiveSettings?.color || "slate"}`;
    const themeClassesToRemove = Array.from(html.classList).filter(
      (cls) => cls.startsWith("theme-") && cls !== desiredThemeClass,
    );
    if (themeClassesToRemove.length) {
      html.classList.remove(...themeClassesToRemove);
    }
    if (!html.classList.contains(desiredThemeClass)) {
      html.classList.add(desiredThemeClass);
    }

    // Remove any previously applied inline styles
    body.style.backgroundImage = "";
    body.style.backgroundColor = "";
    body.style.backgroundAttachment = "";

    if (webAuthRequired && effectiveSettings?.custom && typeof effectiveSettings.custom === "object") {
      applyAppearanceToDocument(effectiveSettings.custom, true);
    }
  }, [
    backgroundImage,
    opacity,
    theme,
    color,
    effectiveSettings?.color,
    effectiveSettings?.font,
    effectiveSettings?.theme,
    effectiveSettings?.custom,
    webAuthRequired,
  ]);

  return (
    <>
      {backgroundImage && (
        <div
          id="background"
          aria-hidden="true"
          style={{
            backgroundImage: `linear-gradient(rgb(var(--bg-color) / ${opacity}), rgb(var(--bg-color) / ${opacity})), url('${backgroundImage}')`,
          }}
        />
      )}
      <div id="appearance-overlay" aria-hidden="true" />
      <div id="page_wrapper" className="relative h-full">
        <div
          id="inner_wrapper"
          tabIndex="-1"
          className={classNames(
            "w-full h-full overflow-auto",
            backgroundBlur &&
              `backdrop-blur${effectiveSettings.background.blur?.length ? `-${effectiveSettings.background.blur}` : ""}`,
            backgroundSaturate && `backdrop-saturate-${effectiveSettings.background.saturate}`,
            backgroundBrightness && `backdrop-brightness-${effectiveSettings.background.brightness}`,
          )}
        >
          {webAuthRequired ? (
            <AccessLogin initialSettings={effectiveSettings} sessionDays={sessionDays} />
          ) : (
            <Index
              initialSettings={initialSettings}
              fallback={fallback}
              webEditEnabled={webEditEnabled}
              webAccessPasswordEnabled={webAccessPasswordEnabled}
            />
          )}
        </div>
      </div>
    </>
  );
}
