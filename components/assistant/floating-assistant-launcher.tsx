"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  X,
  Send,
  Maximize2,
  AlertCircle,
  Loader2,
  Receipt,
  TrendingUp,
  Boxes,
  Users,
  HelpCircle,
  Paperclip,
  Store,
  LogIn,
  UserPlus
} from "lucide-react";
import { AssistantStructuredData } from "@/lib/assistant/types";
import { SafeMarkdown } from "./safe-markdown";
import { ElvoriMascot } from "./elvori-mascot";
import { ElvoriRichCard } from "./elvori-rich-cards";
import { useTranslation } from "@/lib/i18n/context";
import { LanguageSelector } from "@/components/language-selector";

interface Message {
  id: string;
  role: "USER" | "ASSISTANT";
  text: string;
  structuredData?: AssistantStructuredData | null;
  timestamp: string;
}

type LangOption = "hinglish" | "en" | "hi";
type AccessMode = "PUBLIC" | "AUTHENTICATED";

export function FloatingAssistantLauncher() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AccessMode>("PUBLIC");
  const [shopName, setShopName] = useState<string | null>(null);
  const { language: globalLanguage, setLanguage: setGlobalLanguage } = useTranslation();
  const language = globalLanguage === "hi-Latn" ? "hinglish" : (globalLanguage as LangOption);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Detect Authenticated Session Server-Side on Mount
  useEffect(() => {
    let isMounted = true;

    // Restore saved language
    try {
      const savedLang = localStorage.getItem("elvora_assistant_language") as LangOption;
      if (savedLang === "en" || savedLang === "hi" || savedLang === "hinglish") {
        setGlobalLanguage(savedLang === "hinglish" ? "hi-Latn" : savedLang);
      }
    } catch {}

    // Check user auth state
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) throw new Error("Unauthenticated");
        return res.json();
      })
      .then((data) => {
        if (data && data.tenant && isMounted) {
          setMode("AUTHENTICATED");
          setShopName(data.tenant.name || "My Shop");
        }
      })
      .catch(() => {
        if (isMounted) {
          setMode("PUBLIC");
          setShopName(null);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [setGlobalLanguage]);



  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, loading]);

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim() || loading) return;

    setError(null);
    setInput("");
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "USER",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          conversationId: conversationId || undefined,
          language,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process message");
      }

      if (data.mode) {
        setMode(data.mode);
        if (data.shopName) setShopName(data.shopName);
      }

      if (data.conversationId && !conversationId) {
        setConversationId(data.conversationId);
      }

      const assistantMsg: Message = {
        id: data.assistantMessage?.id || `assistant-${Date.now()}`,
        role: "ASSISTANT",
        text: data.text,
        structuredData: data.structuredData,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err.message || "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Authenticated Quick Actions
  const authenticatedShortcuts = [
    {
      label: language === "hi" ? "आज की बिक्री" : language === "hinglish" ? "Today's Sales" : "Today's Sales",
      query: language === "hi" ? "आज की कुल बिक्री कितनी हुई?" : language === "hinglish" ? "Aaj kitna sale hua?" : "What is my total sales today?",
      icon: Receipt,
      color: "text-[#3A6B4C]",
    },
    {
      label: language === "hi" ? "मासिक मुनाफा" : language === "hinglish" ? "Monthly Profit" : "Monthly Profit",
      query: language === "hi" ? "इस महीने का शुद्ध मुनाफा कितना है?" : language === "hinglish" ? "Is month ka net profit kitna hai?" : "What is my net profit this month?",
      icon: TrendingUp,
      color: "text-emerald-600",
    },
    {
      label: language === "hi" ? "कम स्टॉक" : language === "hinglish" ? "Low Stock" : "Low Stock",
      query: language === "hi" ? "कम स्टॉक वाले प्रोडक्ट्स कौन से हैं?" : language === "hinglish" ? "Kaunse product low stock hain?" : "Which products are low on stock?",
      icon: Boxes,
      color: "text-amber-600",
    },
    {
      label: language === "hi" ? "ग्राहक उधार" : language === "hinglish" ? "Customer Udhar" : "Customer Udhar",
      query: language === "hi" ? "ग्राहकों का कितना उधार बाकी है?" : language === "hinglish" ? "Customer udhar kitna baaki hai?" : "How much total Udhar is pending from customers?",
      icon: Users,
      color: "text-indigo-600",
    },
    {
      label: language === "hi" ? "सहायता" : language === "hinglish" ? "Help & Support" : "Help & Support",
      query: language === "hi" ? "काउंटर पीओएस में बिल कैसे बनाएं?" : language === "hinglish" ? "Counter POS kaise use karein?" : "How do I use Counter POS (F2)?",
      icon: HelpCircle,
      color: "text-slate-600",
    },
  ];

  // Public Suggested Questions
  const publicSuggestedQuestions = [
    {
      label: language === "hi" ? "एल्बोरा क्या है?" : language === "hinglish" ? "What is Elvora?" : "What is Elvora?",
      query: "What is Elvora?",
    },
    {
      label: language === "hi" ? "जीएसटी बिलिंग कैसे काम करती है?" : language === "hinglish" ? "How does GST Billing work?" : "How does GST Billing work?",
      query: "How does GST Billing work?",
    },
    {
      label: language === "hi" ? "काउंटर पीओएस क्या है?" : language === "hinglish" ? "What is Counter POS?" : "Tell me about Counter POS (F2)",
      query: "Tell me about Counter POS (F2)",
    },
    {
      label: language === "hi" ? "नया खाता कैसे बनाएं?" : language === "hinglish" ? "How do I create an account?" : "How do I create an account?",
      query: "How do I create an account?",
    },
    {
      label: language === "hi" ? "खाता अनुमोदन (Approval) कैसे होता है?" : language === "hinglish" ? "How does admin approval work?" : "How does admin approval work?",
      query: "How does admin approval work?",
    },
    {
      label: language === "hi" ? "प्लान्स और कीमतें" : language === "hinglish" ? "Frequently Asked Questions" : "Frequently Asked Questions",
      query: "What are the pricing plans and features?",
    },
  ];

  if (pathname === "/assistant") {
    return null;
  }

  return (
    <>
      {/* Floating Trigger Button — Mid-Bottom Dock */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 rounded-xl bg-[#182C1E] px-4 py-2 font-medium text-white shadow-[0_8px_24px_rgba(24,24,22,0.2),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#244330] active:scale-[0.98] transition-[background-color,transform] duration-150 border border-white/15"
          aria-label="Open Elvori Assistant"
        >
          <ElvoriMascot size={26} pose="wave" animate={false} />
          <div className="text-left">
            <span className="text-xs font-medium tracking-normal block leading-tight">Ask Elvori</span>
            <span className="text-[11px] text-[#C5DBC9] font-normal hidden sm:block">
              {mode === "AUTHENTICATED" ? (shopName || "Business Assistant") : "Product Help"}
            </span>
          </div>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#9DCAA2]" />
        </button>
      )}

      {/* Floating Chat Modal — Anchored Mid-Bottom */}
      {isOpen && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 sm:bottom-5 z-50 flex h-[88vh] sm:h-[600px] w-[95vw] max-w-[440px] flex-col rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#182C1E] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <ElvoriMascot size={32} pose="happy" className="bg-white/10 p-0.5 rounded-lg" animate={false} />
              <div className="truncate">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-semibold leading-tight text-white">Elvori</h3>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#C5DBC9]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#9DCAA2] inline-block" />
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-[#DCE8DF] truncate mt-0.5">
                  {mode === "AUTHENTICATED" ? (
                    <span className="inline-flex items-center gap-1">
                      <Store className="h-2.5 w-2.5" />
                      {shopName || "Your Business Assistant"}
                    </span>
                  ) : (
                    "Product Help & Support"
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Global Centralized Language Selector */}
              <LanguageSelector variant="assistant" />

              {/* Fullscreen Workspace Link (if authenticated) */}
              {mode === "AUTHENTICATED" && (
                <Link
                  href="/assistant"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                  title="Open Fullscreen Assistant"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </Link>
              )}

              {/* Close Button */}
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Close Assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Chat Stream Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-slate-50/50">
            {/* If no messages yet, show Mode-Specific Welcome Screen */}
            {messages.length === 0 ? (
              <div className="my-auto py-4 space-y-4 text-center animate-in fade-in duration-300">
                {/* MODE A: PUBLIC WELCOME EXPERIENCE */}
                {mode === "PUBLIC" ? (
                  <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4 text-center">
                    <div className="mx-auto mb-2 flex justify-center">
                      <ElvoriMascot size={64} pose="wave" animate={false} />
                    </div>
                    <h3 className="text-sm font-medium text-[#1A1B19] sm:text-base">
                      {language === "hi"
                        ? "नमस्ते, मैं एल्बोरी हूँ"
                        : language === "hinglish"
                        ? "Main Elvori hoon"
                        : "Elvori Assistant"}
                    </h3>
                    <p className="mt-1 text-xs text-[#4D4F4A] leading-relaxed max-w-xs mx-auto">
                      {language === "hi"
                        ? "मैं एल्बोरा के फ़ीचर्स समझने, जीएसटी बिलिंग और अकाउंट शुरू करने में आपकी सहायता कर सकता हूँ।"
                        : language === "hinglish"
                        ? "Main aapko Elvora ke features, GST billing, inventory aur FAQs me guide kar sakta hoon."
                        : "Get help exploring Elvora features, GST billing, inventory tracking, and onboarding."}
                    </p>

                    {/* Public Quick Category Chips */}
                    <div className="mt-3.5 flex flex-wrap justify-center gap-1.5">
                      {publicSuggestedQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSend(q.query)}
                          className="rounded-lg bg-[#F2F0EB] hover:bg-[#E5F0E5] hover:text-[#2F6644] hover:border-[#9CC2A5] px-2.5 py-1.5 text-xs font-medium text-[#4D4F4A] border border-[#DCDAD3] transition-colors duration-150 text-left"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>

                    {/* Public CTA Buttons */}
                    <div className="mt-4 pt-3 border-t border-[#ECEAE4] flex flex-col gap-2">
                      <Link
                        href="/register"
                        onClick={() => setIsOpen(false)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D1D1D] px-4 py-2 text-xs font-medium text-white hover:bg-[#3A6B4C] transition-colors duration-150"
                      >
                        <UserPlus className="h-3.5 w-3.5" strokeWidth={1.65} />
                        <span>
                          {language === "hi"
                            ? "एल्बोरा पर निःशुल्क खाता बनाएं"
                            : "Create Your Elvora Account"}
                        </span>
                      </Link>
                      <Link
                        href="/login"
                        onClick={() => setIsOpen(false)}
                        className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[#4D4F4A] hover:text-[#3A6B4C] transition-colors duration-150"
                      >
                        <LogIn className="h-3.5 w-3.5" strokeWidth={1.65} />
                        <span>
                          {language === "hi"
                            ? "पहले से खाता है? लॉगिन करें"
                            : "Already have an account? Sign In"}
                        </span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  /* MODE B: AUTHENTICATED WELCOME EXPERIENCE */
                  <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4 text-center">
                    <div className="mx-auto mb-2 flex justify-center">
                      <ElvoriMascot size={60} pose="laptop" animate={false} />
                    </div>
                    <h3 className="text-sm font-medium text-[#1A1B19] sm:text-base">
                      {language === "hi"
                        ? "एल्बोरी बिज़नेस असिस्टेंट"
                        : language === "hinglish"
                        ? "Elvori Business Assistant"
                        : "Elvori Business Assistant"}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#3A6B4C] font-medium">
                      {language === "hi"
                        ? `दुकान: ${shopName || "आपकी दुकान"}`
                        : `${shopName || "Your shop"}`}
                    </p>
                    <p className="mt-1 text-xs text-[#4D4F4A] leading-relaxed max-w-xs mx-auto">
                      {language === "hi"
                        ? "आप अपनी दुकान की बिक्री, मुनाफा, स्टॉक, ग्राहकों के उधार या एल्बोरा फ़ीचर्स के बारे में पूछ सकते हैं।"
                        : language === "hinglish"
                        ? "Aap apne business ke sales, profit, inventory, customers, accounting aur Elvora features ke baare me pooch sakte hain."
                        : "Ask questions about your live shop data, profit and loss, inventory, customer udhar, or module help."}
                    </p>

                    {/* Authenticated Suggested Action Chips */}
                    <div className="mt-3.5 grid grid-cols-2 gap-1.5">
                      {authenticatedShortcuts.map((shortcut, idx) => {
                        const Icon = shortcut.icon;
                        if (pathname === "/assistant") {
    return null;
  }

  return (
                          <button
                            key={idx}
                            onClick={() => handleSend(shortcut.query)}
                            className="flex items-center gap-2 rounded-lg bg-[#F2F0EB] hover:bg-[#E5F0E5] hover:border-[#9CC2A5] p-2 text-left border border-[#DCDAD3] transition-colors duration-150"
                          >
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FAFAF7]">
                              <Icon className={`h-3.5 w-3.5 ${shortcut.color}`} />
                            </div>
                            <span className="text-[11px] font-semibold text-slate-800 truncate">
                              {shortcut.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Message Thread */
              messages.map((msg) => {
                const isUser = msg.role === "USER";
                if (pathname === "/assistant") {
    return null;
  }

  return (
                  <div
                    key={msg.id}
                    className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <ElvoriMascot size={26} pose="happy" className="mt-0.5 shrink-0" />
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${
                        isUser
                          ? "bg-[#3A6B4C] text-white rounded-tr-md"
                          : "bg-[#FAFAF7] text-[#1A1B19] border border-[#E3E1DC] rounded-tl-md"
                      }`}
                    >
                      {/* Markdown rendering with asterisk elimination */}
                      <SafeMarkdown content={msg.text} isUser={isUser} />

                      {/* Rich Cards (Sales Summary, Low Stock Table, Public CTA) */}
                      {!isUser && msg.structuredData && (
                        <ElvoriRichCard
                          data={msg.structuredData}
                          language={language}
                          onActionClick={() => setIsOpen(false)}
                        />
                      )}

                      {/* Suggested Follow-Ups */}
                      {!isUser && msg.structuredData?.suggestedFollowUps && (
                        <div className="mt-2.5 pt-2 border-t border-[#E3E1DC]">
                          <p className="text-[11px] font-medium text-[#757771] mb-1">
                            {language === "hi" ? "संबंधित प्रश्न" : "Related questions"}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {msg.structuredData.suggestedFollowUps.map((q, qIdx) => (
                              <button
                                key={qIdx}
                                onClick={() => handleSend(q)}
                                className="text-[10px] font-semibold bg-[#F3F1EC] hover:bg-[#EBF2ED] hover:text-[#3A6B4C] text-[#1A1B19] px-2 py-1 rounded-md border border-[#E3E1DC] transition-colors text-left"
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div
                        className={`mt-1 text-[9px] font-mono tabular-nums ${
                          isUser ? "text-[#C5DACD] text-right" : "text-[#757771]"
                        }`}
                      >
                        {msg.timestamp}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Loading Indicator with Elvori Thinking Pose */}
            {loading && (
              <div className="flex gap-2 items-center">
                <ElvoriMascot size={26} pose="thinking" className="shrink-0" />
                <div className="flex items-center gap-2 text-[#5B5D57] bg-[#FAFAF7] border border-[#E3E1DC] px-3.5 py-2 rounded-2xl rounded-tl-md">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3A6B4C] shrink-0" />
                  <span className="text-xs font-medium">
                    {language === "hi"
                      ? "एल्बोरी हिसाब लगा रहा है..."
                      : language === "hinglish"
                      ? "Elvori data check kar raha hai..."
                      : "Elvori is calculating..."}
                  </span>
                </div>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                <div className="flex-1 truncate">{error}</div>
                <button
                  onClick={() => handleSend(messages[messages.length - 1]?.text)}
                  className="font-semibold underline text-[10px] shrink-0"
                >
                  {language === "hi" ? "पुनः प्रयास" : "Retry"}
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Action Chips Footer */}
          {mode === "AUTHENTICATED" && (
            <div className="border-t border-[#E3E1DC] bg-[#FAFAF7] px-2.5 py-1.5 overflow-x-auto whitespace-nowrap scrollbar-none flex gap-1.5">
              {authenticatedShortcuts.map((act, i) => {
                const Icon = act.icon;
                if (pathname === "/assistant") {
    return null;
  }

  return (
                  <button
                    key={i}
                    onClick={() => handleSend(act.query)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F3F1EC] hover:bg-[#EBF2ED] hover:text-[#3A6B4C] px-2.5 py-1 text-[11px] font-medium text-[#1A1B19] transition-colors border border-[#E3E1DC] shrink-0"
                  >
                    <Icon className={`h-3 w-3 ${act.color}`} />
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-[#E3E1DC] bg-[#FAFAF7] p-2.5"
          >
            <div className="flex items-center gap-1.5 rounded-xl border border-[#DCD9D0] bg-[#F3F1EC] px-2.5 py-1.5 focus-within:border-[#3A6B4C] focus-within:bg-[#FAFAF7] focus-within:ring-2 focus-within:ring-[#3A6B4C]/15 transition-colors">
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                title="Attachment"
                onClick={() => {}}
                aria-label="Attachments"
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  mode === "PUBLIC"
                    ? (language === "hi"
                        ? "एल्बोरा के बारे में कुछ भी पूछें..."
                        : language === "hinglish"
                        ? "Elvora ke baare me sawaal poochein..."
                        : "Ask about Elvora, features, or getting started...")
                    : (language === "hi"
                        ? "अपनी दुकान का सवाल पूछें (जैसे, आज की बिक्री कितनी है?)..."
                        : language === "hinglish"
                        ? "Apni dukaan ka sawaal yahan poochein..."
                        : "Ask a business question (e.g., today's sales)...")
                }
                className="flex-1 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400"
                disabled={loading}
              />

              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1D1D1D] text-white disabled:opacity-40 hover:bg-[#3A6B4C] transition-colors shrink-0"
                aria-label="Send Query"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
