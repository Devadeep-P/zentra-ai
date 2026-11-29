"use client";

import React, { useEffect, useRef, useState } from "react";
import { VoiceLog } from "@/types/zentra";
import { speakText, stopSpeaking } from "@/lib/tts";
import { enqueueTransaction } from "@/lib/offline-queue";

interface VoiceAssistantModalProps {
  open: boolean;
  initialPhrase?: string;
  editingLog?: VoiceLog | null;
  isOnline?: boolean;
  activeShopId: string;
  onClose: () => void;
  onSaved: () => void;
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string; confidence?: number }> & { isFinal: boolean }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onnomatch: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface ParsedEntitiesState {
  product_name: string | null;
  product_id: string | null;
  quantity: number | null;
  unit: string | null;
  amount: number | null;
  customer_name: string | null;
  customer_id: string | null;
  payment_mode: string | null;
  credit_type: string | null;
  expense_category: string | null;
  title: string | null;
}

const LANG_OPTIONS = [
  { id: "auto", label: "Auto (EN/HI/TE)", speechLang: "en-IN" },
  { id: "en", label: "English", speechLang: "en-IN" },
  { id: "hi", label: "हिन्दी / Hinglish", speechLang: "hi-IN" },
  { id: "te", label: "తెలుగు / Tenglish", speechLang: "te-IN" },
] as const;

export function VoiceAssistantModal({
  open,
  initialPhrase = "",
  editingLog = null,
  isOnline = true,
  activeShopId,
  onClose,
  onSaved,
}: VoiceAssistantModalProps) {
  const [selectedLang, setSelectedLang] = useState<string>("auto");
  const [transcript, setTranscript] = useState("");
  const [pendingLogId, setPendingLogId] = useState<string | null>(null);
  const [detectedLanguage, setDetectedLanguage] = useState<string>("en");
  const [ttsLocale, setTtsLocale] = useState<"te-IN" | "hi-IN" | "en-IN">("en-IN");
  const [ttsMuted, setTtsMuted] = useState(false);

  const [intent, setIntent] = useState<string>("SALE");
  const [itemName, setItemName] = useState<string>("");
  const [productId, setProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<string>("1");
  const [unit, setUnit] = useState<string>("pcs");
  const [amount, setAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<string>("UPI");
  const [customerName, setCustomerName] = useState<string>("");

  const [aiReply, setAiReply] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [followupPrompt, setFollowupPrompt] = useState<string | null>(null);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState(""); // live interim transcript while mic is open
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const errorFiredRef = useRef(false); // tracks whether onerror already fired so onend doesn't double-report
  // Dedup: track last submitted transcript + timestamp to prevent duplicate submissions
  const lastSubmitRef = useRef<{ transcript: string; ts: number } | null>(null);
  // Inline product creation state
  const [showCreateProduct, setShowCreateProduct] = useState(false);
  const [newProductName, setNewProductName] = useState("");
  const [newProductPrice, setNewProductPrice] = useState("");
  const [newProductUnit, setNewProductUnit] = useState("pcs");
  const [creatingProduct, setCreatingProduct] = useState(false);
  // Offline queued flag
  const [queuedOffline, setQueuedOffline] = useState(false);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      stopSpeaking();
      setIsListening(false);
      setInterimText("");
      return;
    }

    setError(null);
    setAiReply(null);
    setFollowupPrompt(null);
    setMissingFields([]);
    setProviderLabel(null);
    setShowCreateProduct(false);
    setQueuedOffline(false);

    if (editingLog) {
      setPendingLogId(editingLog.status === "PENDING" ? editingLog.id : null);
      setTranscript(editingLog.rawTranscript);
      setIntent(editingLog.detectedIntent);
      setAmount(editingLog.amount ? String(editingLog.amount) : "");
      setHasAnalyzed(true);
      try {
        const parsed = JSON.parse(editingLog.parsedPayload);
        const ent = (parsed.entities ?? parsed) as Partial<ParsedEntitiesState & { itemName?: string; customerName?: string; paymentMode?: string }>;
        setItemName(ent.product_name || ent.itemName || "");
        setProductId(ent.product_id || null);
        setQuantity(ent.quantity ? String(ent.quantity) : "1");
        setUnit(ent.unit || "pcs");
        setPaymentMode(ent.payment_mode || ent.paymentMode || "UPI");
        setCustomerName(ent.customer_name || ent.customerName || "");
        if (parsed.detected_language) setDetectedLanguage(parsed.detected_language);
        if (parsed.tts_locale) setTtsLocale(parsed.tts_locale);
        if (Array.isArray(parsed.missing_fields)) setMissingFields(parsed.missing_fields);
        if (parsed.followup_prompt) setFollowupPrompt(parsed.followup_prompt);
        if (parsed.reply) setAiReply(parsed.reply);
      } catch {
        // ignore
      }
    } else {
      setPendingLogId(null);
      setTranscript(initialPhrase);
      setHasAnalyzed(false);
      setItemName("");
      setProductId(null);
      setQuantity("1");
      setUnit("pcs");
      setAmount("");
      setPaymentMode("UPI");
      setCustomerName("");
      if (initialPhrase.trim()) {
        runAssistantAnalysis(initialPhrase.trim(), null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPhrase, editingLog]);

  async function runAssistantAnalysis(
    utterance: string,
    activePendingId: string | null = pendingLogId
  ) {
    if (!utterance.trim()) {
      setError("Speak or type a shop note first.");
      return;
    }

    // Low-confidence guard: too short or just digits to be a meaningful utterance
    const cleaned = utterance.trim();
    if (cleaned.length < 4 && /^[\d\s]+$/.test(cleaned) && !activePendingId) {
      setError("Audio unclear — please speak the full transaction (product, amount, and payment mode).");
      return;
    }

    // Dedup guard: reject identical transcript submitted within 5 seconds
    const now = Date.now();
    if (
      lastSubmitRef.current &&
      lastSubmitRef.current.transcript.toLowerCase() === cleaned.toLowerCase() &&
      now - lastSubmitRef.current.ts < 5000
    ) {
      setError("This exact entry was already submitted just now — please wait a moment before resubmitting.");
      return;
    }
    lastSubmitRef.current = { transcript: cleaned, ts: now };
    setAnalyzing(true);
    setError(null);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: utterance.trim(),
          language: selectedLang,
          pendingLogId: activePendingId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Assistant failed");

      setHasAnalyzed(true);
      setDetectedLanguage(data.detected_language || "en");
      setTtsLocale(data.tts_locale || "en-IN");
      setIntent(data.intent || "SALE");
      setProviderLabel(data.provider || "local-multilingual");

      const ent = (data.entities || {}) as ParsedEntitiesState;
      setItemName(ent.product_name || "");
      setProductId(ent.product_id || null);
      setQuantity(ent.quantity ? String(ent.quantity) : "");
      setUnit(ent.unit || "pcs");
      setAmount(ent.amount ? String(ent.amount) : "");
      setPaymentMode(ent.payment_mode || "UPI");
      setCustomerName(ent.customer_name || "");

      setMissingFields(data.missing_fields || []);
      setAiReply(data.reply || null);
      setFollowupPrompt(data.followup_prompt || null);

      if (data.pendingLogId) {
        setPendingLogId(data.pendingLogId);
        onSaved(); // refresh pending draft into dashboard feed
      }

      if (data.tts_text) {
        speakText(data.tts_text, data.tts_locale || "en-IN", !ttsMuted);
      }

      // If SALE intent but product_id is null and product_name looks like a new item,
      // prompt the shopkeeper to create it inline before saving
      if (
        data.intent === "SALE" &&
        !ent.product_id &&
        ent.product_name &&
        ent.product_name !== "Counter Sale Item"
      ) {
        setShowCreateProduct(true);
        setNewProductName(ent.product_name);
        setNewProductPrice(ent.amount ? String(ent.amount) : "");
      }

      // If this was a follow-up answer resolving slots, clear input for next speech if still missing
      if (activePendingId && (data.missing_fields?.length ?? 0) > 0) {
        setTranscript("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant error");
    } finally {
      setAnalyzing(false);
    }
  }

  async function toggleSpeechRecognition() {
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    // Browser does not support Web Speech API at all
    if (!SpeechRec) {
      setError(
        "Your browser does not support speech recognition. Please use Chrome, Edge, or Safari on Android/iOS, or type your transaction below."
      );
      console.warn("[VoiceAI] SpeechRecognition API not found in this browser.");
      return;
    }

    // === STOP if currently listening ===
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.warn("[VoiceAI] Error stopping recognition:", e);
      }
      setIsListening(false);
      setInterimText("");
      return;
    }

    // === Pre-flight mic permission / getUserMedia check ===
    // This triggers the browser permission dialog when running top-level
    // and catches permission denial or iframe policy blocks cleanly.
    if (navigator?.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Stop audio tracks immediately once permission is verified/granted
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const errObj = err as { name?: string; message?: string };
        console.warn("[VoiceAI] getUserMedia pre-flight error:", errObj.name, errObj.message);
        if (errObj.name === "NotAllowedError" || errObj.name === "PermissionDeniedError") {
          setIsListening(false);
          setInterimText("");
          if (isInIframe) {
            setError(
              "Microphone access is blocked in this embedded preview window (iframe security policy). Open the app in a new browser tab to use voice input."
            );
          } else {
            setError(
              "Microphone permission was not allowed. Please click the lock or camera/mic icon in your browser's address bar to enable microphone access."
            );
          }
          return;
        }
      }
    }

    // === START new recognition session ===
    stopSpeaking();
    setError(null);
    setInterimText("");
    errorFiredRef.current = false;

    const rec = new SpeechRec();

    // Map language pill → speech locale, with graceful fallback
    const chosen = LANG_OPTIONS.find((l) => l.id === selectedLang);
    const preferredLocale = chosen?.speechLang || "en-IN";
    rec.lang = preferredLocale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalTranscript = "";
    let gotAnyResult = false;

    // onstart — fired once mic is actually open and capturing audio
    rec.onstart = () => {
      console.log("[VoiceAI] Recognition started. Locale:", rec.lang);
      setIsListening(true);
    };

    // onresult — fires continuously as words come in (interim) and when utterance ends (final)
    rec.onresult = (event) => {
      let interimAccum = "";
      let finalAccum = "";

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        const conf = result[0].confidence;
        if (result.isFinal) {
          finalAccum += text + " ";
          console.log(`[VoiceAI] Final result[${i}]: "${text}" (confidence: ${conf?.toFixed(2) ?? "n/a"})`);
        } else {
          interimAccum += text;
        }
      }

      if (finalAccum.trim()) {
        finalTranscript = (finalTranscript + " " + finalAccum).trim();
        gotAnyResult = true;
        setTranscript(finalTranscript);
        setInterimText("");
      } else if (interimAccum) {
        setInterimText(interimAccum);
      }
    };

    // onerror — distinguish between real errors vs "no-speech" (user silent)
    rec.onerror = (event) => {
      errorFiredRef.current = true;
      setIsListening(false);
      setInterimText("");

      const errCode = event.error || "unknown";
      console.warn("[VoiceAI] SpeechRecognition error:", errCode, event.message || "");

      switch (errCode) {
        case "not-allowed":
        case "permission-denied":
          if (isInIframe) {
            setError(
              "Microphone access is blocked in this embedded preview frame. Open in a new tab to enable microphone permissions."
            );
          } else {
            setError(
              "Microphone access was not allowed. Please allow microphone permissions in your browser address bar and try again."
            );
          }
          break;
        case "no-speech":
          // Only show "unclear" if no audio was captured at all
          if (!finalTranscript.trim()) {
            setError("No speech detected — please tap Speak and speak your transaction clearly.");
          }
          break;
        case "audio-capture":
          setError(
            "Microphone not found or not working. Check that your device has an accessible microphone."
          );
          break;
        case "network":
          setError(
            "Speech recognition requires an internet connection. Check your network and try again."
          );
          break;
        case "language-not-supported": {
          // Fallback: retry with en-IN
          console.warn(`[VoiceAI] Locale "${preferredLocale}" rejected. Retrying with en-IN.`);
          errorFiredRef.current = false;
          startRecognitionWithLocale("en-IN");
          return;
        }
        case "aborted":
          // Aborted by calling .stop() or .abort() — not an error, ignore silently
          break;
        case "bad-grammar":
          setError("Speech recognition grammar error. Please try again.");
          break;
        default:
          setError(
            `Speech error (${errCode}). Please try again or type your transaction in the text box below.`
          );
      }
    };

    // onnomatch — speech was heard but could not be matched
    rec.onnomatch = () => {
      console.warn("[VoiceAI] onnomatch: speech heard but could not match.");
      if (!finalTranscript.trim()) {
        setError(
          "Could not understand what was said. Please speak clearly and try again, or type your transaction below."
        );
      }
    };

    // onend — recognition session closed (fires after both success and error)
    rec.onend = () => {
      setIsListening(false);
      setInterimText("");
      console.log(
        "[VoiceAI] Recognition ended. Got result:", gotAnyResult,
        "errorFired:", errorFiredRef.current,
        "finalTranscript:", finalTranscript
      );

      // If onerror already handled the state, don't overwrite it
      if (errorFiredRef.current) return;

      if (!finalTranscript.trim()) {
        // Session ended with no transcribed text and no error — user was silent
        setError("No speech detected — please tap Speak and speak your transaction clearly.");
        return;
      }

      // We have a good transcript — send it to the AI
      runAssistantAnalysis(finalTranscript.trim(), pendingLogId);
    };

    recognitionRef.current = rec;

    // Guard: start() can throw synchronously (e.g. if mic hardware is unavailable)
    try {
      rec.start();
      console.log("[VoiceAI] rec.start() called. Waiting for onstart...");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[VoiceAI] rec.start() threw:", msg);
      setIsListening(false);
      setError(
        msg.includes("already started")
          ? "Recognition is already running. Please wait a moment and try again."
          : `Could not start microphone: ${msg}. Please check your browser permissions.`
      );
    }
  }

  /**
   * Internal helper to retry recognition with a different locale (e.g. fallback from te-IN → en-IN).
   * Does not reset transcript state.
   */
  function startRecognitionWithLocale(locale: string) {
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = locale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalTranscript = "";

    rec.onstart = () => {
      console.log("[VoiceAI] Fallback recognition started with locale:", locale);
      setIsListening(true);
    };

    rec.onresult = (event) => {
      let finalAccum = "";
      let interimAccum = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          finalAccum += text + " ";
        } else {
          interimAccum += text;
        }
      }
      if (finalAccum.trim()) {
        finalTranscript = (finalTranscript + " " + finalAccum).trim();
        setTranscript(finalTranscript);
        setInterimText("");
      } else if (interimAccum) {
        setInterimText(interimAccum);
      }
    };

    rec.onerror = (event) => {
      errorFiredRef.current = true;
      setIsListening(false);
      setInterimText("");
      const errCode = event.error || "unknown";
      console.error("[VoiceAI] Fallback recognition error:", errCode);
      setError(
        `Speech recognition failed (${errCode}). Please type your transaction in the box below.`
      );
    };

    rec.onend = () => {
      setIsListening(false);
      setInterimText("");
      if (errorFiredRef.current) return;
      if (!finalTranscript.trim()) {
        setError("No speech detected — please tap Speak and speak your transaction clearly.");
        return;
      }
      runAssistantAnalysis(finalTranscript.trim(), pendingLogId);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch (e) {
      console.error("[VoiceAI] Fallback rec.start() threw:", e);
      setError("Could not start microphone. Please type your transaction below.");
    }
  }

  async function handleConfirm() {
    if (editingLog && editingLog.status !== "PENDING") {
      // Correction on an already-confirmed log
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch(`/api/voice-logs/${editingLog.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "correct",
            rawTranscript: transcript.trim(),
            intent,
            amount: amount ? Number(amount) : undefined,
            paymentMode,
            customerName: customerName.trim() || undefined,
          }),
        });
        if (!res.ok) throw new Error("Failed to save correction");
        onSaved();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save correction");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Offline fallback: queue locally scoped by activeShopId and show success state
    if (!isOnline) {
      enqueueTransaction({
        shopId: activeShopId,
        transcript: transcript.trim() || itemName,
        intent,
        detected_language: detectedLanguage,
        entities: {
          product_name: itemName.trim() || null,
          product_id: productId,
          quantity: quantity ? Number(quantity) : null,
          unit,
          amount: amount ? Number(amount) : null,
          customer_name: customerName.trim() || null,
          payment_mode: paymentMode,
        },
      });
      setQueuedOffline(true);
      speakText(
        "Entry saved offline. It will sync when you reconnect.",
        "en-IN",
        !ttsMuted
      );
      onSaved();
      setTimeout(() => onClose(), 1800);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/transactions/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logId: pendingLogId,
          transcript: transcript.trim() || editingLog?.rawTranscript || itemName,
          detected_language: detectedLanguage,
          intent,
          entities: {
            product_name: itemName.trim() || null,
            product_id: productId,
            quantity: quantity ? Number(quantity) : null,
            unit,
            amount: amount ? Number(amount) : null,
            customer_name: customerName.trim() || null,
            payment_mode: paymentMode,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Confirmation failed");

      if (data.status === "NEEDS_FOLLOWUP") {
        setMissingFields(data.missing_fields || []);
        setFollowupPrompt(data.followup_prompt || data.reply);
        setAiReply(data.reply);
        if (data.log?.id) setPendingLogId(data.log.id);
        if (data.tts_text) {
          speakText(data.tts_text, data.tts_locale || ttsLocale, !ttsMuted);
        }
        onSaved();
        return;
      }

      if (data.tts_text) {
        speakText(data.tts_text, data.tts_locale || ttsLocale, !ttsMuted);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateProductInline() {
    if (!newProductName.trim() || !newProductPrice.trim()) return;
    setCreatingProduct(true);
    setError(null);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProductName.trim(),
          sku: `SKU-${Date.now()}`,
          category: "General",
          unit: newProductUnit,
          costPrice: Math.round(Number(newProductPrice) * 0.6),
          sellingPrice: Number(newProductPrice),
          stockQty: 50,
          lowStockThreshold: 5,
        }),
      });
      if (!res.ok) throw new Error("Failed to create product");
      const created = await res.json();
      setProductId(created.product?.id || created.id || null);
      setItemName(newProductName.trim());
      setShowCreateProduct(false);
      setAiReply(`"${newProductName.trim()}" added to your catalog. You can now confirm the sale.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create product");
    } finally {
      setCreatingProduct(false);
    }
  }

  async function handleCancelDraft() {
    stopSpeaking();
    if (pendingLogId) {
      await fetch("/api/transactions/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logId: pendingLogId,
          detected_language: detectedLanguage,
        }),
      }).catch(() => {});
      onSaved();
    }
    onClose();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#18181B]/25 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#EAE5DE] rounded-t-xl sm:rounded-xl p-5 flex flex-col gap-3.5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full bg-[#D84315] ${
                isListening ? "animate-ping" : ""
              }`}
            />
            <span className="font-display text-[14px] font-bold uppercase tracking-wider text-[#D84315]">
              {editingLog && editingLog.status !== "PENDING"
                ? "Correct Voice Transaction"
                : isListening
                ? "Listening (TE / HI / EN)..."
                : "Zentra Multilingual Voice AI"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !ttsMuted;
                setTtsMuted(next);
                if (next) stopSpeaking();
              }}
              aria-label={ttsMuted ? "Unmute TTS" : "Mute TTS"}
              className="w-9 h-9 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] flex items-center justify-center text-[#5A413A] hover:text-[#D84315] cursor-pointer"
              title={ttsMuted ? "Voice reply muted" : "Voice reply active"}
            >
              <span className="material-symbols-outlined text-[18px]">
                {ttsMuted ? "volume_off" : "volume_up"}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] flex items-center justify-center text-[#18181B] hover:border-[#D84315] cursor-pointer"
              aria-label="Close voice sheet"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Language Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedLang(opt.id)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer ${
                selectedLang === opt.id
                  ? "bg-[#18181B] text-[#FAFAF7]"
                  : "bg-[#F5F4F0] text-[#5A413A] border border-[#EAE5DE]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Transcript & Live Mic */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#5A413A]">
              {pendingLogId && missingFields.length > 0
                ? "Speak or Type Missing Details"
                : "Speech Transcript / Multilingual Text"}
            </label>
            <div className="flex items-center gap-1.5">
              {/* Show Speak button regardless — if unsupported, clicking shows a helpful message */}
              <button
                type="button"
                onClick={toggleSpeechRecognition}
                aria-label={isListening ? "Stop microphone" : "Start voice capture"}
                className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  isListening
                    ? "bg-[#D84315] text-[#FAFAF7] animate-pulse"
                    : "bg-[#FFCCBC] text-[#D84315] hover:bg-[#FED7CA]"
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  {isListening ? "mic" : "mic_none"}
                </span>
                {isListening ? "Listening… (tap to stop)" : "Speak"}
              </button>
              <button
                type="button"
                disabled={analyzing || (!transcript.trim() && !interimText.trim())}
                onClick={() => runAssistantAnalysis(transcript || interimText, pendingLogId)}
                className="px-2.5 py-1 rounded bg-[#18181B] text-[#FAFAF7] text-[11px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40"
              >
                {analyzing ? "Parsing..." : "Parse AI"}
              </button>
            </div>
          </div>

          {/* Live interim transcript display while microphone is open */}
          {isListening && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[#FFF5F2] border border-[#FED7CA] rounded text-[12px] text-[#D84315] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#D84315] animate-ping shrink-0" />
              <span className="italic truncate">
                {interimText || "Listening… speak your transaction now"}
              </span>
            </div>
          )}

          <textarea
            rows={2}
            value={transcript}
            onChange={(e) => {
              setTranscript(e.target.value);
              setError(null); // clear error when user edits manually
            }}
            placeholder='Try Telugu/Tenglish ("Rendu brass diyas Priya ki 1240 UPI ammanu"), Hindi/Hinglish ("3 Chanderi silk becha 2340 cash"), or English'
            className={`w-full rounded border focus:outline-none p-2.5 text-[13px] text-[#18181B] placeholder:text-[#8D6E63]/70 transition-colors ${
              isListening
                ? "bg-[#FFF5F2] border-[#FED7CA] focus:border-[#D84315]"
                : "bg-[#F5F4F0] border-[#EAE5DE] focus:border-[#D84315]"
            }`}
          />

          {/* Analyze Voice Note button (shown when there is text typed) */}
          {!speechSupported && transcript.trim() && !hasAnalyzed && (
            <button
              type="button"
              disabled={analyzing}
              onClick={() => runAssistantAnalysis(transcript, pendingLogId)}
              className="w-full py-2 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40"
            >
              {analyzing ? "Analyzing…" : "Analyze Voice Note"}
            </button>
          )}
        </div>

        {/* AI Conversational Reply & Follow-up Prompt */}
        {aiReply && (
          <div
            className={`rounded p-3 border-l-[3px] flex items-start justify-between gap-2 ${
              missingFields.length > 0
                ? "bg-[#FFF5F2] border border-[#FED7CA] border-l-[#D84315]"
                : "bg-[#F5F4F0] border border-[#EAE5DE] border-l-[#18181B]"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#18181B] text-[#FAFAF7]">
                  {detectedLanguage.toUpperCase()}
                </span>
                {providerLabel && (
                  <span className="text-[10px] font-semibold text-[#8D6E63]">
                    {providerLabel === "gemini" ? "Gemini JSON" : "Zentra Local NLU"}
                  </span>
                )}
                {missingFields.length > 0 && (
                  <span className="text-[10px] font-bold uppercase text-[#D84315]">
                    Needs: {missingFields.join(", ")}
                  </span>
                )}
              </div>
              <p className="text-[13px] font-semibold text-[#18181B]">
                {followupPrompt || aiReply}
              </p>
            </div>
            <button
              type="button"
              onClick={() => speakText(followupPrompt || aiReply, ttsLocale, true)}
              className="w-8 h-8 rounded bg-[#FFFFFF] border border-[#EAE5DE] flex items-center justify-center text-[#D84315] shrink-0 cursor-pointer"
              aria-label="Replay voice reply"
            >
              <span className="material-symbols-outlined text-[16px]">play_arrow</span>
            </button>
          </div>
        )}

        {/* Extracted Structured Slot Fields */}
        {intent !== "QUERY" && (hasAnalyzed || Boolean(editingLog)) && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[#FAFAF7] border border-[#EAE5DE] rounded-lg p-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Intent
              </label>
              <select
                value={intent}
                onChange={(e) => setIntent(e.target.value)}
                className="w-full h-9 px-2 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[12px] font-semibold"
              >
                <option value="SALE">Sale</option>
                <option value="CREDIT">Khata / Udhar</option>
                <option value="EXPENSE">Expense</option>
                <option value="INVENTORY">Inventory</option>
                <option value="NOTE">Vyapar Note</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Amount (₹) {missingFields.includes("amount") && <span className="text-[#D84315]">*</span>}
              </label>
              <input
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Missing ₹"
                className={`w-full h-9 px-2 rounded bg-[#FFFFFF] border text-[13px] font-display font-semibold tabular-nums focus:outline-none ${
                  missingFields.includes("amount")
                    ? "border-[#D84315]"
                    : "border-[#EAE5DE] focus:border-[#D84315]"
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Qty ({unit}) {missingFields.includes("quantity") && <span className="text-[#D84315]">*</span>}
              </label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Qty"
                className={`w-full h-9 px-2 rounded bg-[#FFFFFF] border text-[13px] tabular-nums focus:outline-none ${
                  missingFields.includes("quantity")
                    ? "border-[#D84315]"
                    : "border-[#EAE5DE] focus:border-[#D84315]"
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Product / Item
              </label>
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Item name"
                className="w-full h-9 px-2 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Customer {missingFields.includes("customer_name") && <span className="text-[#D84315]">*</span>}
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name"
                className={`w-full h-9 px-2 rounded bg-[#FFFFFF] border text-[12px] ${
                  missingFields.includes("customer_name")
                    ? "border-[#D84315]"
                    : "border-[#EAE5DE]"
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Payment Mode
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full h-9 px-2 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[12px] font-semibold"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CREDIT">Credit</option>
                <option value="UDHAR">Udhar</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-[#FFF5F2] border border-[#D84315] rounded px-3 py-2.5 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[18px] text-[#D84315] shrink-0 mt-0.5">
              {error.includes("permission") || error.includes("denied") || error.includes("not-allowed") || error.includes("blocked")
                ? "mic_off"
                : error.includes("browser") || error.includes("support")
                ? "warning"
                : "error_outline"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-[#D84315] leading-snug">{error}</p>
              
              {/* If in iframe or blocked by permission policy, offer one-click Open in New Tab */}
              {(isInIframe || error.includes("embedded") || error.includes("iframe")) && (
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      window.open(window.location.href, "_blank", "noopener,noreferrer");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-colors shadow-xs"
                  >
                    <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                    <span>Open in New Tab for Voice Mic</span>
                  </button>
                  <p className="text-[10px] text-[#5A413A] mt-1">
                    Direct browser tabs grant standard microphone permission access.
                  </p>
                </div>
              )}

              {(error.includes("permission") || error.includes("denied") || error.includes("not allowed")) && !isInIframe && (
                <p className="text-[11px] text-[#5A413A] mt-1.5">
                  💡 In your browser: click the 🔒 lock icon in the address bar → Site settings → Allow Microphone, then tap Speak again.
                </p>
              )}

              {(error.includes("browser") || error.includes("support")) && (
                <p className="text-[11px] text-[#5A413A] mt-1.5">
                  💡 You can still type your transaction in the box above and click <strong>Parse AI</strong>.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Offline queued confirmation banner */}
        {queuedOffline && (
          <div className="bg-[#F5F4F0] border border-[#EAE5DE] rounded px-3 py-2.5 flex items-center gap-2 text-[12px] text-[#5A413A]">
            <span className="material-symbols-outlined text-[16px] text-[#D84315]">cloud_sync</span>
            <span>Entry saved offline — will sync automatically when you reconnect.</span>
          </div>
        )}

        {/* Inline Product Creation Prompt */}
        {showCreateProduct && !queuedOffline && (
          <div className="bg-[#FFF5F2] border border-[#D84315] rounded-lg p-3.5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-[#D84315]">add_box</span>
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#D84315]">
                "{itemName}" not in catalog — add it now?
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  className="w-full h-9 px-2 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Selling Price (₹)
                </label>
                <input
                  type="number"
                  value={newProductPrice}
                  onChange={(e) => setNewProductPrice(e.target.value)}
                  className="w-full h-9 px-2 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[13px] font-display tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Unit
                </label>
                <select
                  value={newProductUnit}
                  onChange={(e) => setNewProductUnit(e.target.value)}
                  className="w-full h-9 px-2 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[12px]"
                >
                  <option value="pcs">pcs</option>
                  <option value="meters">meters</option>
                  <option value="sets">sets</option>
                  <option value="kg">kg</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCreateProduct(false)}
                className="h-8 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[#5A413A] text-[11px] font-semibold cursor-pointer"
              >
                Skip — use as note
              </button>
              <button
                type="button"
                disabled={creatingProduct || !newProductName.trim() || !newProductPrice.trim()}
                onClick={handleCreateProductInline}
                className="h-8 px-3 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                {creatingProduct ? "Adding…" : "Add to Catalog"}
              </button>
            </div>
          </div>
        )}

        {/* Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE5DE]">
          <button
            type="button"
            onClick={handleCancelDraft}
            className="h-10 px-3.5 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[#5A413A] hover:text-[#18181B] text-[12px] font-semibold cursor-pointer"
          >
            {pendingLogId ? "Cancel Draft" : "Close"}
          </button>

          <div className="flex items-center gap-2 ml-auto">
            {!hasAnalyzed && !editingLog ? (
              <button
                type="button"
                disabled={analyzing || (!transcript.trim() && !interimText.trim())}
                onClick={() => runAssistantAnalysis(transcript.trim() || interimText.trim(), null)}
                className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wide disabled:opacity-50 cursor-pointer"
              >
                {analyzing ? "Analyzing..." : "Analyze Voice Note"}
              </button>
            ) : intent === "QUERY" ? (
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded bg-[#18181B] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wide cursor-pointer"
              >
                Done
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wide disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? "Saving..."
                  : editingLog && editingLog.status !== "PENDING"
                  ? "Save Correction"
                  : "Confirm & Commit"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
