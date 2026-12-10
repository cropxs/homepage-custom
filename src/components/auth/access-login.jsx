import Head from "next/head";
import { useState } from "react";
import { MdLockOutline, MdVisibility, MdVisibilityOff } from "react-icons/md";

export default function AccessLogin({ initialSettings = {}, sessionDays = 365 }) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const title = initialSettings?.title || "Homepage";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "访问密码错误");
        setSubmitting(false);
        return;
      }
      window.location.reload();
    } catch {
      setErrorMsg("网络请求失败，请稍后重试");
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>{title} - 访问验证</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <main className="relative z-10 flex min-h-screen w-full items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm rounded-2xl border border-white/50 dark:border-white/15 bg-white/75 dark:bg-theme-900/75 backdrop-blur-xl backdrop-saturate-150 shadow-2xl p-6 sm:p-8 text-theme-800 dark:text-theme-100">
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 dark:bg-sky-400/15 border border-sky-500/25 flex items-center justify-center text-sky-600 dark:text-sky-400 shadow-xs">
              <MdLockOutline className="w-6 h-6" />
            </div>
            <div className="mt-4 text-xl font-bold tracking-tight text-theme-900 dark:text-white">{title}</div>
            <p className="mt-1 text-xs text-theme-600 dark:text-theme-300">请输入访问密码以解锁面板</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50/90 dark:bg-rose-950/70 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            <div>
              <label htmlFor="web-access-password" className="sr-only">
                访问密码
              </label>
              <div className="relative">
                <input
                  id="web-access-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入访问密码"
                  autoComplete="current-password"
                  autoFocus
                  required
                  className="w-full rounded-xl border border-theme-300/80 dark:border-theme-600/80 bg-white/90 dark:bg-theme-800/80 pl-3.5 pr-10 py-2.5 text-sm text-theme-900 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                  className="absolute inset-y-0 right-2.5 flex items-center text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 cursor-pointer"
                >
                  {showPassword ? <MdVisibilityOff className="w-4 h-4" /> : <MdVisibility className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !password}
              className="w-full rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-[0.99] px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-sky-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? "验证中..." : "解锁进入"}
            </button>

            <p className="text-center text-[11px] text-theme-500 dark:text-theme-400">
              验证通过后当前设备将保持免登录 {sessionDays} 天
            </p>
          </form>
        </div>
      </main>
    </>
  );
}
