"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Loader2 } from "lucide-react";

const BAND_OPTIONS = [
  "",
  "4.0",
  "4.5",
  "5.0",
  "5.5",
  "6.0",
  "6.5",
  "7.0",
  "7.5",
  "8.0",
  "8.5",
  "9.0",
];

function toNum(v: string): number | null {
  return v === "" ? null : Number(v);
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1
  const [currentOverall, setCurrentOverall] = useState("");
  const [currentWriting, setCurrentWriting] = useState("");
  const [currentSpeaking, setCurrentSpeaking] = useState("");

  // Step 2 (optional criteria)
  const [curWTaTr, setCurWTaTr] = useState("");
  const [curWCc, setCurWCc] = useState("");
  const [curWLr, setCurWLr] = useState("");
  const [curWGra, setCurWGra] = useState("");
  const [curSFc, setCurSFc] = useState("");
  const [curSLr, setCurSLr] = useState("");
  const [curSGra, setCurSGra] = useState("");
  const [curSP, setCurSP] = useState("");

  // Step 3 (targets)
  const [targetOverall, setTargetOverall] = useState("7.0");
  const [examDate, setExamDate] = useState("");
  const [tgtWTaTr, setTgtWTaTr] = useState("7.0");
  const [tgtWCc, setTgtWCc] = useState("7.0");
  const [tgtWLr, setTgtWLr] = useState("7.0");
  const [tgtWGra, setTgtWGra] = useState("7.0");
  const [tgtSFc, setTgtSFc] = useState("7.0");
  const [tgtSLr, setTgtSLr] = useState("7.0");
  const [tgtSGra, setTgtSGra] = useState("7.0");
  const [tgtSP, setTgtSP] = useState("7.0");

  // Step 4 (BYOK)
  const [apiKey, setApiKey] = useState("");
  const [preferredModel, setPreferredModel] = useState("gemini-4-hydrogen");
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        const p = data?.profile;
        if (!p) return;
        if (p.currentOverall != null) setCurrentOverall(String(p.currentOverall));
        if (p.currentWriting != null) setCurrentWriting(String(p.currentWriting));
        if (p.currentSpeaking != null) setCurrentSpeaking(String(p.currentSpeaking));
        if (p.targetOverall != null) setTargetOverall(String(p.targetOverall));
        if (p.examDate) setExamDate(String(p.examDate).slice(0, 10));
        const cc = p.currentCriteriaJson;
        if (cc?.writing) {
          if (cc.writing.ta_tr != null) setCurWTaTr(String(cc.writing.ta_tr));
          if (cc.writing.cc != null) setCurWCc(String(cc.writing.cc));
          if (cc.writing.lr != null) setCurWLr(String(cc.writing.lr));
          if (cc.writing.gra != null) setCurWGra(String(cc.writing.gra));
        }
        if (cc?.speaking) {
          if (cc.speaking.fc != null) setCurSFc(String(cc.speaking.fc));
          if (cc.speaking.lr != null) setCurSLr(String(cc.speaking.lr));
          if (cc.speaking.gra != null) setCurSGra(String(cc.speaking.gra));
          if (cc.speaking.p != null) setCurSP(String(cc.speaking.p));
        }
        const tc = p.targetCriteriaJson;
        if (tc?.writing) {
          if (tc.writing.ta_tr != null) setTgtWTaTr(String(tc.writing.ta_tr));
          if (tc.writing.cc != null) setTgtWCc(String(tc.writing.cc));
          if (tc.writing.lr != null) setTgtWLr(String(tc.writing.lr));
          if (tc.writing.gra != null) setTgtWGra(String(tc.writing.gra));
        }
        if (tc?.speaking) {
          if (tc.speaking.fc != null) setTgtSFc(String(tc.speaking.fc));
          if (tc.speaking.lr != null) setTgtSLr(String(tc.speaking.lr));
          if (tc.speaking.gra != null) setTgtSGra(String(tc.speaking.gra));
          if (tc.speaking.p != null) setTgtSP(String(tc.speaking.p));
        }
      })
      .finally(() => setLoadingProfile(false));
  }, []);

  async function saveProfileOnly() {
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exam_date: examDate || null,
        current_overall: toNum(currentOverall),
        current_writing: toNum(currentWriting),
        current_speaking: toNum(currentSpeaking),
        current_criteria_json: {
          writing: {
            ta_tr: toNum(curWTaTr),
            cc: toNum(curWCc),
            lr: toNum(curWLr),
            gra: toNum(curWGra),
          },
          speaking: {
            fc: toNum(curSFc),
            lr: toNum(curSLr),
            gra: toNum(curSGra),
            p: toNum(curSP),
          },
        },
        target_overall: toNum(targetOverall),
        target_criteria_json: {
          writing: {
            ta_tr: toNum(tgtWTaTr),
            cc: toNum(tgtWCc),
            lr: toNum(tgtWLr),
            gra: toNum(tgtWGra),
          },
          speaking: {
            fc: toNum(tgtSFc),
            lr: toNum(tgtSLr),
            gra: toNum(tgtSGra),
            p: toNum(tgtSP),
          },
        },
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data?.error?.message_vi || "Không thể lưu hồ sơ.");
    }
  }

  async function handleTestKey() {
    if (!apiKey.trim()) return;
    setVerifying(true);
    setVerifyMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/settings/api-key/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: apiKey.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message_vi || "Key không hợp lệ.");
        return;
      }
      setVerifyMsg(data.message_vi);
    } catch {
      setError("Không thể kiểm tra kết nối.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleFinish(skipKey: boolean) {
    setSaving(true);
    setError(null);
    try {
      await saveProfileOnly();
      if (!skipKey && apiKey.trim()) {
        const keyRes = await fetch("/api/settings/api-key", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: apiKey.trim(),
            preferred_model: preferredModel,
          }),
        });
        if (!keyRes.ok) {
          const data = await keyRes.json();
          throw new Error(data?.error?.message_vi || "Lưu API key thất bại.");
        }
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingProfile) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Đang tải hồ sơ năng lực...
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Hồ sơ năng lực đầu vào
          </h1>
          <p className="text-sm text-slate-500">
            Bước {step} / 4 — Dùng để AI gợi ý sửa bài vừa sức và theo dõi tiến độ
          </p>
        </div>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4].map((s) => (
            <span
              key={s}
              className={`h-2 w-7 rounded-full ${
                s <= step ? "bg-blue-600" : "bg-slate-200"
              }`}
            />
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h2 className="font-semibold text-slate-800">
            1. Band hiện tại của bạn (nếu chưa từng thi, chọn mức ước lượng)
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <BandSelect
              label="Overall hiện tại"
              value={currentOverall}
              onChange={setCurrentOverall}
            />
            <BandSelect
              label="Writing hiện tại"
              value={currentWriting}
              onChange={setCurrentWriting}
            />
            <BandSelect
              label="Speaking hiện tại"
              value={currentSpeaking}
              onChange={setCurrentSpeaking}
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div>
            <h2 className="font-semibold text-slate-800">
              2. Điểm từng tiêu chí hiện tại (không biết có thể bỏ qua)
            </h2>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Writing
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <BandSelect label="TA / TR" value={curWTaTr} onChange={setCurWTaTr} />
              <BandSelect label="CC" value={curWCc} onChange={setCurWCc} />
              <BandSelect label="LR" value={curWLr} onChange={setCurWLr} />
              <BandSelect label="GRA" value={curWGra} onChange={setCurWGra} />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Speaking
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <BandSelect label="FC" value={curSFc} onChange={setCurSFc} />
              <BandSelect label="LR" value={curSLr} onChange={setCurSLr} />
              <BandSelect label="GRA" value={curSGra} onChange={setCurSGra} />
              <BandSelect label="Pronunciation" value={curSP} onChange={setCurSP} />
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <h2 className="font-semibold text-slate-800">
            3. Mục tiêu của bạn & Ngày dự kiến thi
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <BandSelect
              label="Overall mục tiêu"
              value={targetOverall}
              onChange={setTargetOverall}
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Ngày dự kiến thi (tùy chọn)
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Mục tiêu Writing
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <BandSelect label="TA / TR" value={tgtWTaTr} onChange={setTgtWTaTr} />
              <BandSelect label="CC" value={tgtWCc} onChange={setTgtWCc} />
              <BandSelect label="LR" value={tgtWLr} onChange={setTgtWLr} />
              <BandSelect label="GRA" value={tgtWGra} onChange={setTgtWGra} />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">
              Mục tiêu Speaking
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <BandSelect label="FC" value={tgtSFc} onChange={setTgtSFc} />
              <BandSelect label="LR" value={tgtSLr} onChange={setTgtSLr} />
              <BandSelect label="GRA" value={tgtSGra} onChange={setTgtSGra} />
              <BandSelect label="Pronunciation" value={tgtSP} onChange={setTgtSP} />
            </div>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800">
                4. Nhập Gemini API Key cá nhân (BYOK)
              </h2>
              <p className="text-sm text-slate-500">
                Mỗi thành viên tự dùng API key miễn phí/trả phí lấy từ{" "}
                <a
                  href="https://aistudio.google.com/api-keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 underline"
                >
                  Google AI Studio
                </a>
                . Key được mã hóa AES-256-GCM trên server.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Gemini API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AQ.... hoặc AIza..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Model ưu tiên
            </label>
            <select
              value={preferredModel}
              onChange={(e) => setPreferredModel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="gemini-4-hydrogen">
                gemini-4-hydrogen (Cân bằng, tự fallback nếu quá tải)
              </option>
              <option value="gemini-3.5-flash-lite">
                gemini-3.5-flash-lite (Nhanh, tiết kiệm token)
              </option>
              <option value="gemini-3.1-flash-lite">
                gemini-3.1-flash-lite (Nhẹ, dự phòng quota free)
              </option>
              <option value="gemini-4-carbon">
                gemini-4-carbon (Suy luận sâu nhất)
              </option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleTestKey}
              disabled={!apiKey.trim() || verifying}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 flex items-center gap-2"
            >
              {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
              Kiểm tra kết nối
            </button>
          </div>

          {verifyMsg && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {verifyMsg}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep(step + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 text-sm font-medium"
          >
            Tiếp tục
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinish(true)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Bỏ qua key, vào Dashboard
            </button>
            <button
              type="button"
              disabled={saving || !apiKey.trim()}
              onClick={() => handleFinish(false)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2 text-sm font-medium"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Lưu & Hoàn tất
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function BandSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
      >
        {BAND_OPTIONS.map((b) => (
          <option key={b || "empty"} value={b}>
            {b === "" ? "Chưa rõ" : b}
          </option>
        ))}
      </select>
    </div>
  );
}
