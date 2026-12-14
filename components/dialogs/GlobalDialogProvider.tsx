"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {stegaClean} from "next-sanity";

import type { OrderableBakeryCategory } from "@/lib/preorder/products";
import {getBerlinDateKey} from "@/lib/content/openingHours";
import type {SiteNotice} from "@/sanity/types/business";

import { PreorderDialog } from "./PreorderDialog";
import { ProductWishDialog } from "./ProductWishDialog";
import {dialogStyles} from "./DialogShell";

type DialogName = "preorder" | "productWish" | "siteNotice";

type DialogContextValue = {
  openDialog: (dialog: DialogName) => void;
  closeDialog: () => void;
};

const DialogContext = createContext<DialogContextValue | null>(null);

type GlobalDialogProviderProps = {
  children: ReactNode;
  pickupAvailability: { minimumDate: string; maximumDate: string; suggestedDate: string; holidayDates: string[] };
  preorderCategories: OrderableBakeryCategory[];
  siteNotice?: SiteNotice;
};

const noticeDatePattern = /(?:Montag,\s+den\s+)?\d{1,2}\.\s+\p{L}+\s+\d{4}(?:\s+bis einschließlich\s+\d{1,2}\.\s+\p{L}+\s+\d{4})?/gu;

function renderNoticeBody(body: string) {
  const matches = [...body.matchAll(noticeDatePattern)];
  if (!matches.length) return body;

  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const [index, match] of matches.entries()) {
    const start = match.index ?? 0;
    if (start > cursor) parts.push(body.slice(cursor, start));
    parts.push(<strong key={`date-${index}`}>{match[0]}</strong>);
    cursor = start + match[0].length;
  }
  if (cursor < body.length) parts.push(body.slice(cursor));
  return parts;
}

function SiteNoticeDialog({isOpen, notice, onClose}: {isOpen: boolean; notice: SiteNotice; onClose: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const buttonHref = stegaClean(notice.buttonHref || "").trim();
  const buttonLabel = stegaClean(notice.buttonLabel || "").trim();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return <dialog
    aria-labelledby="site-notice-title"
    className={`${dialogStyles.dialog} ${dialogStyles.siteNoticeDialog}`}
    onCancel={onClose}
    onClose={onClose}
    onClick={(event) => { if (event.target === ref.current) onClose(); }}
    ref={ref}
  >
    <div className={dialogStyles.form}>
      <button aria-label="Hinweis schließen" className={dialogStyles.close} onClick={onClose} type="button">×</button>
      <header className={dialogStyles.header}>
        <p className={dialogStyles.eyebrow}>Aktuelle Information</p>
        <h2 id="site-notice-title">{stegaClean(notice.title || "")}</h2>
      </header>
      {notice.body && <p className={dialogStyles.siteNoticeBody}>{renderNoticeBody(stegaClean(notice.body))}</p>}
      <div className={dialogStyles.siteNoticeActions}>
        {buttonLabel && buttonHref.startsWith("/") && <Link className={dialogStyles.siteNoticeLink} href={buttonHref} onClick={onClose}>{buttonLabel}</Link>}
        {buttonLabel && buttonHref.startsWith("https://") && <a className={dialogStyles.siteNoticeLink} href={buttonHref} onClick={onClose} rel="noreferrer" target="_blank">{buttonLabel}</a>}
        <button className={dialogStyles.siteNoticeDismiss} onClick={onClose} type="button">Hinweis schließen</button>
      </div>
    </div>
  </dialog>;
}

export function GlobalDialogProvider({ children, pickupAvailability, preorderCategories, siteNotice }: GlobalDialogProviderProps) {
  const noticeStart = stegaClean(siteNotice?.showFrom || "");
  const noticeEnd = stegaClean(siteNotice?.showThrough || "");
  const todayKey = getBerlinDateKey();
  const noticeIsInDateRange = (!noticeStart || todayKey >= noticeStart) && (!noticeEnd || todayKey <= noticeEnd);
  const noticeIsComplete = Boolean(siteNotice?.isEnabled && stegaClean(siteNotice.title || "").trim() && stegaClean(siteNotice.body || "").trim() && noticeIsInDateRange);
  const noticeVersion = JSON.stringify([siteNotice?.isEnabled, siteNotice?.title, siteNotice?.body, siteNotice?.showFrom, siteNotice?.showThrough, siteNotice?.buttonLabel, siteNotice?.buttonHref]);
  const [activeDialog, setActiveDialog] = useState<DialogName | null>(null);
  const closeDialog = useCallback(() => setActiveDialog(null), []);
  const value = useMemo(() => ({ openDialog: setActiveDialog, closeDialog }), [closeDialog]);

  useEffect(() => {
    if (!noticeIsComplete || activeDialog) return;
    const frame = window.requestAnimationFrame(() => {
      try {
        if (window.sessionStorage.getItem("gg:dismissed-site-notice") !== noticeVersion) setActiveDialog("siteNotice");
      } catch {
        setActiveDialog("siteNotice");
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeDialog, noticeIsComplete, noticeVersion]);

  const dismissNotice = useCallback(() => {
    try { window.sessionStorage.setItem("gg:dismissed-site-notice", noticeVersion); } catch { /* Storage may be disabled in the browser. */ }
    closeDialog();
  }, [closeDialog, noticeVersion]);

  return (
    <DialogContext.Provider value={value}>
      {children}
      <PreorderDialog categories={preorderCategories} isOpen={activeDialog === "preorder"} onClose={closeDialog} pickupAvailability={pickupAvailability} />
      <ProductWishDialog isOpen={activeDialog === "productWish"} onClose={closeDialog} />
      {siteNotice && <SiteNoticeDialog isOpen={activeDialog === "siteNotice"} notice={siteNotice} onClose={dismissNotice} />}
    </DialogContext.Provider>
  );
}

export function useGlobalDialogs() {
  const context = useContext(DialogContext);
  if (!context) throw new Error("useGlobalDialogs must be used within GlobalDialogProvider");
  return context;
}
