// HomeTasker family status: an iPhone widget that runs in the Scriptable app.
// Setup: paste into a new Scriptable script, run it once and sign in, then add
// a Scriptable widget to the Home Screen and pick this script.
/* global Keychain, Alert, ListWidget, Color, Font, Script, DateFormatter, Device, SFSymbol, Size, config, args */

// The password is never stored, only the refresh token, in the iOS Keychain.
const STORE = "hometasker.widget";
const CACHE = "hometasker.widget.cache";

const TEXT = {
  en: {
    title: "Family status", home: "Home", away: "Away", busy: "Busy", sleeping: "Sleeping",
    none: "No status yet", member: "Home member", offline: "Offline, last seen",
    setup: "Open the script in Scriptable to sign in", noHouse: "You are not in a household yet",
    failed: "Could not load. It retries automatically.",
  },
  vi: {
    title: "Trạng thái gia đình", home: "Ở nhà", away: "Đi vắng", busy: "Đang bận", sleeping: "Đang ngủ",
    none: "Chưa có trạng thái", member: "Thành viên", offline: "Ngoại tuyến, dữ liệu lúc",
    setup: "Mở mã trong Scriptable để đăng nhập", noHouse: "Bạn chưa tham gia hộ gia đình nào",
    failed: "Không tải được. Sẽ tự thử lại.",
  },
  zh: {
    title: "家人状态", home: "在家", away: "外出", busy: "忙碌", sleeping: "睡觉中",
    none: "暂无状态", member: "家庭成员", offline: "离线，数据时间",
    setup: "请在 Scriptable 中打开脚本并登录", noHouse: "您还没有加入家庭",
    failed: "无法加载，稍后自动重试。",
  },
};
const T = TEXT[Device.language().slice(0, 2)] ?? TEXT.en;
// SF Symbols closest to the app's status icons.
const ICONS = { home: "house.fill", away: "figure.walk", busy: "minus.circle.fill", sleeping: "moon.fill" };

// The app's colors (src/index.css): light theme, then black theme.
const color = (light, dark, alpha = 1) =>
  Color.dynamic(new Color(light, alpha), new Color(dark, alpha));
const INK = color("#1d1d1f", "#f5f5f7");
const DIM = color("#1d1d1f", "#f5f5f7", 0.6);
const BLUE = color("#0066cc", "#2997ff");
const BLUE_TINT = color("#0066cc", "#2997ff", 0.15);
const GREEN = color("#15803d", "#4ade80");
const GREEN_TINT = color("#16a34a", "#4ade80", 0.15);
const GREY_TINT = color("#1d1d1f", "#f5f5f7", 0.08);

async function send(url, { method = "GET", body, token, form } = {}) {
  const request = new Request(url);
  request.method = method;
  request.headers = {
    "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
  if (body) request.body = form ? body : JSON.stringify(body);
  const data = await request.loadJSON();
  const status = request.response.statusCode;
  if (status >= 400) {
    const error = Array.isArray(data) ? data[0]?.error : data.error;
    throw Object.assign(new Error(error?.message ?? `HTTP ${status}`), { status });
  }
  return data;
}

async function signIn() {
  const form = new Alert();
  form.title = "Sign in to HomeTasker";
  form.message = "API key and project ID are in Firebase console > Project settings.";
  form.addTextField("Firebase API key");
  form.addTextField("Firebase project ID");
  form.addTextField("Email");
  form.addSecureTextField("Password");
  form.addTextField("App address (optional, opens on tap)");
  form.addAction("Sign in");
  form.addCancelAction("Cancel");
  if ((await form.presentAlert()) === -1) return null;
  const [apiKey, projectId, email, password, appUrl] = [0, 1, 2, 3, 4].map((i) =>
    form.textFieldValue(i),
  );
  const auth = await send(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey.trim()}`,
    { method: "POST", body: { email: email.trim(), password, returnSecureToken: true } },
  );
  const saved = {
    apiKey: apiKey.trim(),
    projectId: projectId.trim(),
    refreshToken: auth.refreshToken,
    appUrl: appUrl.trim(),
  };
  Keychain.set(STORE, JSON.stringify(saved));
  if (Keychain.contains(CACHE)) Keychain.remove(CACHE);
  return saved;
}

function toMember(doc) {
  const fields = doc.fields ?? {};
  const status = fields.status?.mapValue?.fields;
  const key = status?.key?.stringValue;
  const updatedAt = status?.updatedAt?.timestampValue;
  return {
    id: doc.name.split("/").pop(),
    name:
      fields.displayName?.stringValue ||
      fields.email?.stringValue?.split("@")[0] ||
      T.member,
    key: Object.hasOwn(ICONS, key) ? key : null,
    note: status?.note?.stringValue?.trim() ?? "",
    // Firestore sends nanoseconds, which Date cannot always read.
    updatedAt: updatedAt ? Date.parse(updatedAt.replace(/\.\d+/, "")) : null,
  };
}

// Returns null when the account has no household.
async function loadMembers({ apiKey, projectId, refreshToken }) {
  const auth = await send(`https://securetoken.googleapis.com/v1/token?key=${apiKey}`, {
    method: "POST",
    form: true,
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
  });
  const token = auth.id_token;
  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const me = await send(`${base}/users/${auth.user_id}`, { token });
  const householdId = me.fields?.householdId?.stringValue;
  if (!householdId) return null;
  const rows = await send(`${base}:runQuery`, {
    method: "POST",
    token,
    body: {
      structuredQuery: {
        from: [{ collectionId: "users" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "householdId" },
            op: "EQUAL",
            value: { stringValue: householdId },
          },
        },
      },
    },
  });
  return rows
    .filter((row) => row.document)
    .map((row) => toMember(row.document))
    .sort(
      (a, b) =>
        (b.id === auth.user_id) - (a.id === auth.user_id) || a.name.localeCompare(b.name),
    );
}

// A clock time, not "5 minutes ago": iOS redraws widgets rarely.
function timeText(ms) {
  const format = new DateFormatter();
  format.useShortTimeStyle();
  if (new Date(ms).toDateString() !== new Date().toDateString()) format.useShortDateStyle();
  return format.string(new Date(ms));
}

function line(parent, value, { size = 12, bold = false, color: textColor = INK } = {}) {
  const text = parent.addText(value);
  text.font = bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  text.textColor = textColor;
  text.lineLimit = 1;
  return text;
}

function symbol(parent, name, size, tint) {
  const image = parent.addImage(SFSymbol.named(name).image);
  image.imageSize = new Size(size, size);
  image.tintColor = tint;
}

function row(parent) {
  const stack = parent.addStack();
  stack.layoutHorizontally();
  stack.centerAlignContent();
  return stack;
}

function memberRow(widget, member, small) {
  const atHome = member.key === "home";
  const label = member.key ? T[member.key] : T.none;
  const stack = row(widget);

  const size = small ? 26 : 28;
  const avatar = row(stack);
  avatar.size = new Size(size, size);
  avatar.cornerRadius = size / 2;
  avatar.backgroundColor = atHome ? GREEN_TINT : BLUE_TINT;
  avatar.addSpacer();
  line(avatar, (Array.from(member.name)[0] ?? "?").toUpperCase(), {
    bold: true,
    color: atHome ? GREEN : BLUE,
  });
  avatar.addSpacer();
  stack.addSpacer(8);

  const column = stack.addStack();
  column.layoutVertically();
  line(column, member.name, { bold: true });
  const detail = small
    ? label
    : [member.updatedAt && timeText(member.updatedAt), member.note].filter(Boolean).join(" · ");
  if (detail) line(column, detail, { size: 10, color: DIM });
  stack.addSpacer();
  if (small) return;

  const pill = row(stack);
  pill.setPadding(3, 7, 3, 7);
  pill.cornerRadius = 9;
  pill.backgroundColor = atHome ? GREEN_TINT : GREY_TINT;
  if (member.key) {
    symbol(pill, ICONS[member.key], 10, atHome ? GREEN : INK);
    pill.addSpacer(3);
  }
  line(pill, label, { size: 10, bold: true, color: atHome ? GREEN : member.key ? INK : DIM });
}

async function buildWidget(saved, family) {
  const widget = new ListWidget();
  widget.backgroundColor = color("#ffffff", "#272729");
  widget.setPadding(12, 14, 12, 14);
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const header = row(widget);
  symbol(header, "house.fill", 12, BLUE);
  header.addSpacer(5);
  line(header, T.title, { size: 13, bold: true });
  widget.addSpacer(8);
  if (!saved) {
    line(widget, T.setup, { color: DIM }).lineLimit = 3;
    return widget;
  }
  if (saved.appUrl) widget.url = saved.appUrl;

  let members;
  let staleSince = null;
  try {
    members = await loadMembers(saved);
    if (members) Keychain.set(CACHE, JSON.stringify({ at: Date.now(), members }));
    else if (Keychain.contains(CACHE)) Keychain.remove(CACHE);
  } catch (err) {
    console.error(`Family status: ${err.message}`);
    // A refused request (4xx) must not keep showing household data.
    if (err.status >= 400 && err.status < 500) {
      line(widget, T.setup, { color: DIM }).lineLimit = 3;
      return widget;
    }
    if (!Keychain.contains(CACHE)) {
      line(widget, T.failed, { color: DIM }).lineLimit = 3;
      return widget;
    }
    ({ members, at: staleSince } = JSON.parse(Keychain.get(CACHE)));
  }
  if (!members) {
    line(widget, T.noHouse, { color: DIM }).lineLimit = 3;
    return widget;
  }

  const small = family === "small";
  // What fits each widget height.
  const limit = family === "large" ? 8 : 3;
  for (const member of members.slice(0, limit)) {
    memberRow(widget, member, small);
    widget.addSpacer(5);
  }
  if (members.length > limit) line(widget, `+${members.length - limit}`, { size: 10, color: DIM });
  if (staleSince) line(widget, `${T.offline} ${timeText(staleSince)}`, { size: 10, color: DIM });
  // Keeps a short list at the top instead of floating in the middle.
  widget.addSpacer();
  return widget;
}

let saved = Keychain.contains(STORE) ? JSON.parse(Keychain.get(STORE)) : null;

if (config.runsInWidget) {
  Script.setWidget(await buildWidget(saved, config.widgetFamily));
} else {
  const menu = new Alert();
  menu.title = "HomeTasker widget";
  if (saved) menu.addAction("Preview");
  menu.addAction(saved ? "Sign in again" : "Sign in");
  if (saved) menu.addDestructiveAction("Sign out");
  menu.addCancelAction("Cancel");
  const choice = args.queryParameters?.choice ?? (await menu.presentSheet());
  if (saved && choice === 2) {
    Keychain.remove(STORE);
    if (Keychain.contains(CACHE)) Keychain.remove(CACHE);
  } else if (choice !== -1) {
    try {
      if (!saved || choice === 1) saved = await signIn();
      if (saved) await (await buildWidget(saved, "medium")).presentMedium();
    } catch (err) {
      const failed = new Alert();
      failed.title = "Sign in failed";
      failed.message = err.message;
      failed.addCancelAction("OK");
      await failed.presentAlert();
    }
  }
}
Script.complete();
