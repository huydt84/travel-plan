"use client";

import Link from "next/link";
import { ADMIN_ROUTES } from "../lib/admin-routes.mjs";
import { signIn, signOut } from "../lib/auth-client.mjs";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLocale } from "./LocaleProvider";
import Button from "./ui/Button";
import adminShellStyles from "../src/styles/admin-shell.module.css";
import loginStyles from "../src/styles/admin-login.module.css";

export default function AdminAccess({ scope, viewer }) {
  return viewer?.email ? <ContributorOnly user={viewer} /> : <Login scope={scope} />;
}

function Login({ scope }) {
  const { t } = useLocale();
  return (
    <main
      className={`${adminShellStyles["admin-shell"]} ${loginStyles["admin-login-shell"]}`}
    >
      <section className={loginStyles["admin-login-card"]}>
        <LanguageSwitcher />
        <Link href="/" className={adminShellStyles["admin-back"]}>
          {t("common.backToSchedule")}
        </Link>
        <h1>{t("admin.loginTitle")}</h1>
        <p>{t("admin.loginDescription")}</p>
        <button
          className={loginStyles["google-login"]}
          type="button"
          onClick={() => signIn("google", { redirectTo: scope === "personal" ? "/trips/manage" : ADMIN_ROUTES.trips })}
        >
          <GoogleIcon />
          {t("common.loginGoogle")}
        </button>
      </section>
    </main>
  );
}

function ContributorOnly({ user }) {
  const { t } = useLocale();
  return (
    <main
      className={`${adminShellStyles["admin-shell"]} ${loginStyles["admin-login-shell"]}`}
    >
      <section className={loginStyles["admin-login-card"]}>
        <LanguageSwitcher />
        <Link href="/" className={adminShellStyles["admin-back"]}>
          {t("common.backToSchedule")}
        </Link>
        <h1>{t("admin.contributorTitle")}</h1>
        <p>
          <strong>{user.email}</strong> {t("adminExtra.message001")}
        </p>
        <Link
          className={`${loginStyles["google-login"]} ${loginStyles["contributor-link"]}`}
          href="/"
        >
          {t("admin.openScheduleFeedback")}
        </Link>
        <Button
          variant="ghost"
          className={loginStyles["contributor-logout"]}
          type="button"
          onClick={() => signOut({ redirectTo: "/" })}
        >
          {t("adminExtra.message002")}
        </Button>
      </section>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
      <path
        fill="#4285F4"
        d="M21.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.3h5.4a4.6 4.6 0 0 1-2 3v2.8h3.5c2-1.9 3.2-4.6 3.2-7.9Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.9 0 5.3-1 7-2.6l-3.5-2.8a6.3 6.3 0 0 1-9.4-3.3H2.5v2.9A10.6 10.6 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.1 13.3A6.4 6.4 0 0 1 6 9.7v-3H2.5a10 10 0 0 0 0 9.5l3.6-2.9Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.6c1.6 0 3 .5 4.2 1.7l3.1-3A10.5 10.5 0 0 0 2.5 6.7L6 9.7A6.3 6.3 0 0 1 12 5.6Z"
      />
    </svg>
  );
}
