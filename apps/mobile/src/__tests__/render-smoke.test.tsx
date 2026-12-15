import React from "react";
import { describe, expect, it, vi } from "vitest";

const { memDb, mockSqlite, mockDb } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { BaseSQLiteDatabase, SQLiteSyncDialect } = require("drizzle-orm/sqlite-core") as typeof import("drizzle-orm/sqlite-core");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ExpoSQLiteSession } = require("drizzle-orm/expo-sqlite/session") as {
    ExpoSQLiteSession: new (client: unknown, dialect: unknown, schema: unknown) => unknown;
  };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const schema = require("@force-to-learning/shared/db/sqlite") as typeof import("@force-to-learning/shared/db/sqlite");

  const dbSync = new DatabaseSync(":memory:");
  const sqliteAdapter = {
    execSync: (sql: string) => dbSync.exec(sql),
    prepareSync: (sql: string) => {
      const stmt = dbSync.prepare(sql);
      return {
        executeSync: (params: unknown[] = []) => {
          stmt.setReturnArrays(false);
          const trimmed = sql.trim().toLowerCase();
          if (trimmed.startsWith("select")) {
            const rows = stmt.all(...(params as []));
            return {
              changes: 0,
              lastInsertRowId: 0,
              getAllSync: () => rows,
              getFirstSync: () => rows[0] ?? null
            };
          }
          const res = stmt.run(...(params as []));
          return {
            changes: Number(res.changes),
            lastInsertRowId: Number(res.lastInsertRowid),
            getAllSync: () => [],
            getFirstSync: () => null
          };
        },
        executeForRawResultSync: (params: unknown[] = []) => {
          stmt.setReturnArrays(true);
          const rows = stmt.all(...(params as []));
          return { getAllSync: () => rows };
        }
      };
    },
    withTransactionSync: (fn: () => void) => {
      dbSync.exec("BEGIN");
      try {
        fn();
        dbSync.exec("COMMIT");
      } catch (e) {
        dbSync.exec("ROLLBACK");
        throw e;
      }
    }
  };

  const dialect = new SQLiteSyncDialect();
  const session = new ExpoSQLiteSession(sqliteAdapter, dialect, schema);

  return {
    memDb: dbSync,
    mockSqlite: sqliteAdapter,
    mockDb: new BaseSQLiteDatabase("sync", dialect, session as never, schema as never)
  };
});

vi.mock("react-native", () => {
  const mk = (name: string) => name;
  class MockAnimatedValue {
    _val: number;
    constructor(v: number) {
      this._val = v;
    }
    setValue(v: number) {
      this._val = v;
    }
    interpolate() {
      return this._val;
    }
  }
  class MockAnimatedValueXY {
    x: MockAnimatedValue;
    y: MockAnimatedValue;
    constructor(v: { x: number; y: number }) {
      this.x = new MockAnimatedValue(v.x);
      this.y = new MockAnimatedValue(v.y);
    }
    setValue(v: { x: number; y: number }) {
      this.x.setValue(v.x);
      this.y.setValue(v.y);
    }
  }
  const animResult = () => ({ start: (cb?: () => void) => cb?.() });
  return {
    I18nManager: { isRTL: false, getConstants: () => ({ doLeftAndRightSwapInRTL: true }) },
    Platform: { OS: "android", select: (m: Record<string, unknown>) => m.android ?? m.default },
    StyleSheet: { create: <T,>(s: T): T => s, flatten: (s: unknown) => s },
    View: mk("View"),
    Text: mk("Text"),
    Image: mk("Image"),
    Pressable: mk("Pressable"),
    ScrollView: mk("ScrollView"),
    FlatList: mk("FlatList"),
    Modal: mk("Modal"),
    TextInput: mk("TextInput"),
    ActivityIndicator: mk("ActivityIndicator"),
    KeyboardAvoidingView: mk("KeyboardAvoidingView"),
    Linking: { openURL: vi.fn() },
    Alert: { alert: vi.fn() },
    Easing: { out: () => () => 0, cubic: () => 0 },
    PanResponder: { create: () => ({ panHandlers: {} }) },
    Animated: {
      View: mk("Animated.View"),
      Value: MockAnimatedValue,
      ValueXY: MockAnimatedValueXY,
      timing: animResult,
      spring: animResult,
      parallel: animResult
    }
  };
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 })
}));

vi.mock("react-native-svg", () => {
  const mk = (name: string) => name;
  return {
    __esModule: true,
    default: mk("Svg"),
    Svg: mk("Svg"),
    Path: mk("Path"),
    Circle: mk("Circle"),
    Rect: mk("Rect"),
    Line: mk("Line")
  };
});

vi.mock("expo-router", () => {
  const Stack = ({ children }: { children: React.ReactNode }) =>
    React.createElement("Stack", null, children);
  Stack.Screen = ({ name }: { name: string }) => React.createElement("Screen", { name });
  return {
    Stack,
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useFocusEffect: (fn: () => void) => {
      fn();
    },
    useLocalSearchParams: () => ({ id: "d1" })
  };
});

vi.mock("expo-status-bar", () => ({
  StatusBar: () => null
}));

vi.mock("expo-secure-store", () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {}
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-0000-0000-000000000001"
}));

vi.mock("expo-file-system", () => ({
  documentDirectory: "file:///mock-docs/",
  getInfoAsync: async () => ({ exists: false }),
  makeDirectoryAsync: async () => {},
  downloadAsync: async (url: string, local: string) => ({ status: 200, uri: local || url })
}));

vi.mock("../db/client", () => ({
  sqlite: mockSqlite,
  db: mockDb,
  initializeDatabase: () => {
    memDb.exec(`
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY NOT NULL, owner_id TEXT, is_public INTEGER NOT NULL DEFAULT 1,
        slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, description TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY NOT NULL, folder_id TEXT NOT NULL, slug TEXT NOT NULL,
        title TEXT NOT NULL, doc_type TEXT NOT NULL, source TEXT,
        cover_image_url TEXT, author TEXT, description TEXT, published_at TEXT, level TEXT,
        tags TEXT NOT NULL DEFAULT '[]', metadata TEXT NOT NULL DEFAULT '{}',
        order_index INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS segments (
        id TEXT PRIMARY KEY NOT NULL, document_id TEXT NOT NULL, order_index INTEGER NOT NULL,
        section_title TEXT, is_heading INTEGER NOT NULL DEFAULT 0,
        segment_type TEXT NOT NULL DEFAULT 'text', media_url TEXT,
        en_text TEXT NOT NULL, ar_translation TEXT NOT NULL, ar_explanation TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS highlights (
        id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, segment_id TEXT NOT NULL,
        selected_text TEXT NOT NULL, start_offset INTEGER NOT NULL, end_offset INTEGER NOT NULL,
        color TEXT NOT NULL, note TEXT, is_dirty INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS study_items (
        id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, folder_id TEXT NOT NULL,
        document_id TEXT, segment_id TEXT, kind TEXT NOT NULL, trigger_text TEXT NOT NULL,
        context_text TEXT, content TEXT, status TEXT NOT NULL DEFAULT 'pending',
        payload TEXT NOT NULL DEFAULT '{}', is_dirty INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS sync_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reading_progress (
        document_id TEXT PRIMARY KEY NOT NULL, last_segment_id TEXT,
        last_segment_index INTEGER NOT NULL DEFAULT 0, scroll_offset REAL NOT NULL DEFAULT 0,
        progress_percent INTEGER NOT NULL DEFAULT 0, furthest_segment_id TEXT,
        furthest_segment_index INTEGER NOT NULL DEFAULT 0, furthest_scroll_offset REAL NOT NULL DEFAULT 0,
        max_progress_percent INTEGER NOT NULL DEFAULT 0, bookmark_segment_id TEXT,
        bookmark_segment_index INTEGER, is_dirty INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
      );
    `);
  }
}));

import RootLayout from "../../app/_layout";
import DashboardScreen from "../../app/index";
import FolderDetailScreen from "../../app/folder/[id]";
import DocumentReaderScreen from "../../app/document/[id]";
import { AppHeader } from "../components/AppHeader";
import { HeaderControls } from "../components/HeaderControls";
import { LoginModal } from "../components/LoginModal";
import { AppAlertModal } from "../components/AppAlertModal";
import { InlineMarkdownText, resolveInlineMarkdownColors } from "../components/InlineMarkdownText";
import { EMBER_INK_THEME, OBSIDIAN_EMERALD_THEME } from "../theme/tokens";
import { SegmentImageCard } from "../components/SegmentImageCard";
import { initializeDatabase } from "../db/client";
import { ThemeProvider } from "../theme/ThemeContext";
import { LanguageProvider } from "../i18n/LanguageContext";

function renderReactTree(node: React.ReactNode): string {
  type HooksDispatcher = {
    useState: <T>(init: T | (() => T)) => [T, (v: T) => void];
    useReducer: <S, A>(reducer: (s: S, a: A) => S, init: S) => [S, (a: A) => void];
    useEffect: (fn: () => void) => void;
    useLayoutEffect: (fn: () => void) => void;
    useCallback: <T>(fn: T) => T;
    useMemo: <T>(fn: () => T) => T;
    useRef: <T>(init: T) => { current: T };
    useContext: <T>(ctx: React.Context<T> & { _currentValue?: T }) => T;
    useId: () => string;
    useImperativeHandle: () => void;
    useDebugValue: () => void;
    useDeferredValue: <T>(v: T) => T;
    useTransition: () => [boolean, (fn: () => void) => void];
    useSyncExternalStore: <T>(_sub: unknown, getSnap: () => T) => T;
  };
  let idCounter = 0;
  const states: unknown[] = [];
  let stateCursor = 0;
  const pendingEffects: Array<() => void> = [];
  const dispatcher: HooksDispatcher = {
    useState: <T,>(init: T | (() => T)) => {
      const idx = stateCursor++;
      if (!(idx in states)) {
        states[idx] = typeof init === "function" ? (init as () => T)() : init;
      }
      const setVal = (v: T | ((prev: T) => T)) => {
        states[idx] = typeof v === "function" ? (v as (prev: T) => T)(states[idx] as T) : v;
      };
      return [states[idx] as T, setVal as (v: T) => void];
    },
    useReducer: <S, A>(_r: (s: S, a: A) => S, init: S) => [init, () => {}],
    useEffect: (fn: () => void) => {
      pendingEffects.push(fn);
    },
    useLayoutEffect: () => {},
    useCallback: <T,>(fn: T) => fn,
    useMemo: <T,>(fn: () => T) => fn(),
    useRef: <T,>(init: T) => ({ current: init }),
    useContext: <T,>(ctx: React.Context<T> & { _currentValue?: T }) => ctx._currentValue as T,
    useId: () => `:r${++idCounter}:`,
    useImperativeHandle: () => {},
    useDebugValue: () => {},
    useDeferredValue: <T,>(v: T) => v,
    useTransition: () => [false, (fn: () => void) => fn()],
    useSyncExternalStore: <T,>(_sub: unknown, getSnap: () => T) => getSnap()
  };

  const internals = (React as unknown as {
    __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?: { H: HooksDispatcher | null };
  }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const prevH = internals?.H ?? null;
  if (internals) internals.H = dispatcher;

  const walk = (item: React.ReactNode): string => {
    if (item === null || item === undefined || typeof item === "boolean") return "";
    if (typeof item === "string" || typeof item === "number") return String(item);
    if (Array.isArray(item)) return item.map(walk).join("");
    if (!React.isValidElement(item)) return "";

    const el = item as React.ReactElement<Record<string, unknown>>;
    const type = el.type as unknown;
    const props = el.props ?? {};

    if (typeof type === "symbol") {
      return walk(props.children as React.ReactNode);
    }
    if (typeof type === "function") {
      const fnType = type as { prototype?: { isReactComponent?: unknown } } & ((
        p: Record<string, unknown>
      ) => React.ReactNode);
      if (fnType.prototype?.isReactComponent) {
        const Cls = fnType as unknown as new (p: Record<string, unknown>) => {
          render: () => React.ReactNode;
        };
        const instance = new Cls(props);
        return walk(instance.render());
      }
      const rendered = fnType(props);
      return walk(rendered);
    }
    if (typeof type === "object" && type !== null) {
      const obj = type as { $$typeof?: symbol; _currentValue?: unknown; Provider?: unknown; render?: (p: Record<string, unknown>, r: unknown) => React.ReactNode };
      // React 19 Context object used directly as <Ctx value={...}>
      if ("_currentValue" in obj && "value" in props) {
        const oldVal = obj._currentValue;
        obj._currentValue = props.value;
        try {
          return walk(props.children as React.ReactNode);
        } finally {
          obj._currentValue = oldVal;
        }
      }
      if (obj.render) {
        return walk(obj.render(props, null));
      }
    }
    if (typeof type === "string") {
      const headerRendered = typeof props.header === "function"
        ? walk((props.header as (p: unknown) => React.ReactNode)({
            options: { title: "Test Title" },
            back: { title: "Back" },
            navigation: { goBack: () => {} }
          }))
        : "";
      const listHeader = props.ListHeaderComponent
        ? (typeof props.ListHeaderComponent === "function"
            ? walk((props.ListHeaderComponent as () => React.ReactNode)())
            : walk(props.ListHeaderComponent as React.ReactNode))
        : "";
      const listEmpty = props.ListEmptyComponent
        ? (typeof props.ListEmptyComponent === "function"
            ? walk((props.ListEmptyComponent as () => React.ReactNode)())
            : walk(props.ListEmptyComponent as React.ReactNode))
        : "";
      return `<${type}>${headerRendered}${listHeader}${listEmpty}${walk(props.children as React.ReactNode)}</${type}>`;
    }
    return walk(props.children as React.ReactNode);
  };

  try {
    let out = walk(node);
    if (pendingEffects.length > 0) {
      const effects = pendingEffects.splice(0);
      for (const ef of effects) ef();
      stateCursor = 0;
      out = walk(node);
    }
    return out;
  } finally {
    if (internals) internals.H = prevH;
  }
}

describe("screen and component smoke imports", () => {
  it("loads all routes and components and executes pure render trees", () => {
    initializeDatabase();

    const layoutHtml = renderReactTree(React.createElement(RootLayout));
    expect(layoutHtml).toContain("Stack");

    const dashHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(DashboardScreen)
        )
      )
    );
    expect(dashHtml).toContain("View");

    const folderHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(FolderDetailScreen)
        )
      )
    );
    expect(folderHtml).toContain("View");

    const docHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(DocumentReaderScreen)
        )
      )
    );
    expect(docHtml).toContain("View");

    const headerHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(AppHeader, {
            title: "لوحة القراءة",
            canGoBack: true,
            onBack: () => {}
          })
        )
      )
    );
    expect(headerHtml).toContain("لوحة القراءة");

    const alertHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(AppAlertModal, {
            alert: {
              visible: true,
              title: "تنبيه",
              message: "رسالة",
              tone: "info"
            },
            onDismiss: () => {}
          })
        )
      )
    );
    expect(alertHtml).toContain("تنبيه");

    const loginHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(LoginModal, {
            visible: true,
            onClose: () => {},
            onSuccess: () => {}
          })
        )
      )
    );
    expect(loginHtml).toContain("View");

    const imageCardHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(SegmentImageCard, {
            mediaUrl: "https://example.com/diagram.png",
            caption: "Figure I-1. C4 conference system context diagram"
          })
        )
      )
    );
    expect(imageCardHtml).toContain("Image");

    expect(typeof HeaderControls).toBe("function");
    expect(typeof InlineMarkdownText).toBe("function");

    expect(resolveInlineMarkdownColors(OBSIDIAN_EMERALD_THEME)).toEqual({
      text: OBSIDIAN_EMERALD_THEME.textSecondary,
      heading: OBSIDIAN_EMERALD_THEME.textPrimary,
      bold: OBSIDIAN_EMERALD_THEME.textPrimary,
      codeBg: OBSIDIAN_EMERALD_THEME.codeBg,
      codeText: OBSIDIAN_EMERALD_THEME.codeText
    });
    expect(resolveInlineMarkdownColors(OBSIDIAN_EMERALD_THEME, "translation")).toEqual({
      text: OBSIDIAN_EMERALD_THEME.translationText,
      heading: OBSIDIAN_EMERALD_THEME.textPrimary,
      bold: OBSIDIAN_EMERALD_THEME.textPrimary,
      codeBg: OBSIDIAN_EMERALD_THEME.codeBg,
      codeText: OBSIDIAN_EMERALD_THEME.codeText
    });
    expect(resolveInlineMarkdownColors(EMBER_INK_THEME, "explanation")).toEqual({
      text: EMBER_INK_THEME.explanationText,
      heading: EMBER_INK_THEME.explanationHeadingText,
      bold: EMBER_INK_THEME.explanationHeadingText,
      codeBg: EMBER_INK_THEME.codeBg,
      codeText: EMBER_INK_THEME.codeText
    });

    const explanationHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(InlineMarkdownText, {
          text: "**توضيح:** مصطلح `local-first`",
          variant: "explanation"
        })
      )
    );
    expect(explanationHtml).toContain("local-first");

    const richMarkdownHtml = renderReactTree(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(InlineMarkdownText, {
          text: "| المقياس | القيمة |\n| --- | ---: |\n| `LCP` | `1.32 s` |\n\n```python\nprint('ok')\n```",
          variant: "translation"
        })
      )
    );
    expect(richMarkdownHtml).toContain("LCP");
    expect(richMarkdownHtml).toContain("1.32 s");
    expect(richMarkdownHtml).toContain("print('ok')");
  });
});
