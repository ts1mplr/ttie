"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Layers,
  Loader2,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  getStoredApiKeyPool,
  saveStoredApiKeyPool,
} from "@/lib/client/api-key-pool";

interface KeyStatus {
  has_key: boolean;
  key_preview: string | null;
  preferred_model: string;
  is_valid: boolean;
  last_verified_at: string | null;
}

interface InviteItem {
  id: string;
  code: string;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "invites"
    ? "invites"
    : searchParams.get("tab") === "profile"
      ? "profile"
      : "api-key";

  const [tab, setTab] = useState<"api-key" | "profile" | "invites">(initialTab);
  const [role, setRole] = useState<"admin" | "member">("member");
  const [keyStatus, setKeyStatus] = useState<KeyStatus | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [preferredModel, setPreferredModel] = useState("gemini-4-hydrogen");
  const [poolText, setPoolText] = useState("");
  const [poolCount, setPoolCount] = useState(0);
  const [invites, setInvites] = useState<InviteItem[]>([]);
  const [maxUses, setMaxUses] = useState(5);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function loadAll() {
    const [meRes, keyRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/settings/api-key"),
    ]);
    if (meRes.ok) {
      const meData = await meRes.json();
      const userRole = meData?.user?.role === "admin" ? "admin" : "member";
      setRole(userRole);
      if (userRole === "admin") {
        const invRes = await fetch("/api/invites");
        if (invRes.ok) {
          const invData = await invRes.json();
          setInvites(invData.items ?? []);
        }
      }
    }
    if (keyRes.ok) {
      const kd = (await keyRes.json()) as KeyStatus;
      setKeyStatus(kd);
      if (kd.preferred_model) setPreferredModel(kd.preferred_model);
    }
  }

  useEffect(() => {
    loadAll();
    const storedPool = getStoredApiKeyPool();
    setPoolText(storedPool.join("\n"));
    setPoolCount(storedPool.length);
  }, []);

  function handleSaveKeyPool(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const saved = saveStoredApiKeyPool(poolText);
    setPoolText(saved.join("\n"));
    setPoolCount(saved.length);
    setMsg(
      saved.length > 0
        ? `Đã lưu ${saved.length} API key dự phòng trên trình duyệt (tự động đổi key khi gặp lỗi 429).`
        : "Đã xóa danh sách API key dự phòng."
    );
  }

  function handleClearKeyPool() {
    setMsg(null);
    setErr(null);
    saveStoredApiKeyPool("");
    setPoolText("");
    setPoolCount(0);
    setMsg("Đã xóa toàn bộ danh sách API key dự phòng trên trình duyệt.");
  }

  async function handleSaveKey(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/settings/api-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKeyInput.trim(),
          preferred_model: preferredModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error?.message_vi || "Lưu API key thất bại.");
        return;
      }
      setKeyStatus(data);
      setApiKeyInput("");
      setMsg("Đã xác thực và lưu Gemini API key an toàn.");
    } catch {
      setErr("Không thể kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyStored() {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/settings/api-key/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferred_model: preferredModel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error?.message_vi || "Key không hợp lệ.");
        return;
      }
      setMsg(data.message_vi);
      await loadAll();
    } catch {
      setErr("Lỗi kiểm tra kết nối.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteKey() {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/settings/api-key", { method: "DELETE" });
      if (res.ok) {
        setMsg("Đã xóa Gemini API key của bạn.");
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvite() {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ max_uses: maxUses }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error?.message_vi || "Không tạo được mã mời.");
        return;
      }
      setMsg(`Đã tạo mã mời ${data.invite.code}`);
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleInvite(id: string, isActive: boolean) {
    await fetch(`/api/invites/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !isActive }),
    });
    await loadAll();
  }

  function copyInviteLink(code: string) {
    const url = `${window.location.origin}/register?code=${code}`;
    navigator.clipboard.writeText(url);
    setMsg(`Đã sao chép link mời: ${url}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cài đặt</h1>
        <p className="text-sm text-slate-500">
          Quản lý Gemini API key cá nhân (BYOK), hồ sơ năng lực và lời mời nhóm
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("api-key")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
            tab === "api-key"
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Gemini API Key (BYOK)
        </button>
        <button
          type="button"
          onClick={() => setTab("profile")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
            tab === "profile"
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Hồ sơ năng lực
        </button>
        {role === "admin" && (
          <button
            type="button"
            onClick={() => setTab("invites")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
              tab === "invites"
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Mời bạn bè (Admin)
          </button>
        )}
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      {tab === "api-key" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900">
                  Trạng thái key hiện tại
                </h2>
                <p className="text-sm text-slate-500">
                  {keyStatus?.has_key
                    ? `${keyStatus.key_preview} · ${
                        keyStatus.is_valid ? "Hợp lệ" : "Cần kiểm tra lại"
                      }`
                    : "Chưa lưu API key nào"}
                </p>
              </div>
            </div>

            {keyStatus?.has_key && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleVerifyStored}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Kiểm tra kết nối
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteKey}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa key
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSaveKey} className="space-y-4 pt-4 border-t border-slate-100">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {keyStatus?.has_key ? "Cập nhật Gemini API Key mới" : "Nhập Gemini API Key"}
              </label>
              <input
                type="password"
                required
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AQ.... hoặc AIza..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="text-xs text-slate-500 mt-1">
                Lấy key tại{" "}
                <a
                  href="https://aistudio.google.com/api-keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 underline"
                >
                  Google AI Studio
                </a>
                . Key được mã hóa AES-256-GCM trước khi lưu vào database.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Model mặc định
              </label>
              <select
                value={preferredModel}
                onChange={(e) => setPreferredModel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Khuyên dùng)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Nhanh, nhẹ)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Nhẹ, dự phòng quota free)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (Suy luận sâu)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={busy || !apiKeyInput.trim()}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium inline-flex items-center gap-2"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Kiểm tra & Lưu key
            </button>
          </form>

          <form
            onSubmit={handleSaveKeyPool}
            className="space-y-3 pt-5 border-t border-slate-100"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-600" />
                <label className="text-sm font-semibold text-slate-900">
                  Danh sách nhiều Gemini API Key (Dự phòng chống lỗi 429 · Lưu ở localStorage)
                </label>
              </div>
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {poolCount} key dự phòng
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Nhập mỗi dòng 1 API key (tối đa 10 key, bỏ qua dòng trống hoặc dòng bắt đầu bằng <code>#</code>). Khi chấm bài Writing/Speaking gặp lỗi 429, hệ thống sẽ tự xoay sang key tiếp theo và tự fallback model dự phòng.
            </p>
            <textarea
              rows={4}
              spellCheck={false}
              autoCorrect="off"
              autoComplete="off"
              value={poolText}
              onChange={(e) => setPoolText(e.target.value)}
              placeholder={"AQ.xxxx_key_1\nAIzaSyxxxx_key_2\nAQ.xxxx_key_3"}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono leading-relaxed text-slate-900"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
              >
                Lưu danh sách key
              </button>
              {poolCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearKeyPool}
                  className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa danh sách
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {tab === "profile" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="font-semibold text-slate-900">
            Cập nhật band hiện tại & mục tiêu
          </h2>
          <p className="text-sm text-slate-600">
            Bạn có thể mở lại wizard 4 bước để chỉnh sửa band đầu vào, điểm từng
            tiêu chí và mục tiêu thi bất cứ lúc nào.
          </p>
          <Link
            href="/onboarding"
            className="inline-flex items-center rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
          >
            Mở trình chỉnh sửa hồ sơ năng lực
          </Link>
        </div>
      )}

      {tab === "invites" && role === "admin" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                Mã mời bạn bè vào nhóm kín
              </h2>
              <p className="text-sm text-slate-500">
                Mỗi người bạn đăng ký qua mã mời sẽ tự nhập Gemini API key riêng
                của họ.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Số lượt tối đa:</label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value) || 5)}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateInvite}
                className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 text-sm font-medium inline-flex items-center gap-1.5"
              >
                <UserPlus className="h-4 w-4" />
                Tạo mã mời
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {invites.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">Chưa có mã mời nào.</p>
            ) : (
              invites.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono font-semibold text-slate-900 text-sm">
                      {inv.code}
                    </p>
                    <p className="text-xs text-slate-500">
                      Đã dùng {inv.usedCount}/{inv.maxUses} lượt ·{" "}
                      {inv.isActive ? "Đang hoạt động" : "Đã khóa"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyInviteLink(inv.code)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Chép link
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleInvite(inv.id, inv.isActive)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {inv.isActive ? "Khóa" : "Mở lại"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Đang tải cài đặt...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
