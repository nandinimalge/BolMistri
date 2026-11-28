import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CarFront,
  Check,
  CheckCheck,
  CircleHelp,
  ClipboardList,
  IndianRupee,
  Languages,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  Radio,
  ReceiptText,
  ShieldCheck,
  Square,
  Trash2,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GarageHeader } from "@/components/garage-header";
import { useBusiness } from "@/components/business-provider";
import { createBill, newId } from "@/lib/business";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  defaultRates,
  estimateLink,
  parseRepair,
  rupees,
  totalPrice,
  type JobItem,
} from "@/lib/garage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BolMistri — Voice Repair Job Card" },
      {
        name: "description",
        content:
          "Create garage repair job cards hands-free in Hindi and Hinglish, manage service rates, and share instant WhatsApp estimates.",
      },
      { property: "og:title", content: "BolMistri — Voice Repair Job Card" },
      {
        property: "og:description",
        content:
          "Your garage, your voice. Hands-free job cards and instant WhatsApp repair estimates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type SpeechResult = { isFinal: boolean; 0?: { transcript: string } };
type SpeechEvent = { results: ArrayLike<SpeechResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const presets = [
  {
    model: "Honda Activa 6G",
    label: "Activa",
    text: "Activa ka front brake pad aur engine oil change karo",
  },
  {
    model: "Hero Splendor",
    label: "Splendor",
    text: "Splendor ka clutch wire replace aur chain lubing karni hai",
  },
  {
    model: "Maruti Suzuki Swift",
    label: "Swift",
    text: "Swift ka air filter aur spark plug badalna hai",
  },
];
const noiseMessage = "Shoor zyada hai ya mic off hai — niche diye presets try karein";

function Waveform() {
  return (
    <div className="waveform" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

function Index() {
  const [english, setEnglish] = useState(false);
  const { rates, setRates, items, setItems, vehicle, setVehicle, customer, setCustomer, phone, setPhone, saveBill, setShareStatus, ready, storageError } = useBusiness();
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rateOpen, setRateOpen] = useState(false);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [sendError, setSendError] = useState("");
  const sending = useRef(false);
  const draft = useRef<{ signature: string; id: string } | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const nextLine = useRef(Math.max(0, ...items.map((item) => item.lineId)));
  const total = totalPrice(items);
  const t = (hinglish: string, en: string) => (english ? en : hinglish);
  useEffect(
    () => () => {
      recognition.current?.abort();
    },
    [],
  );

  function applyText(text: string) {
    setTranscript(text);
    const result = parseRepair(text, rates);
    if (result.command === "clear") {
      setClearOpen(true);
      return;
    }
    if (result.command === "remove") {
      setItems((current) => current.slice(0, -1));
      setNotice(t("Last item hata diya", "Last item removed"));
      setError("");
      return;
    }
    if (!result.matches.length) {
      setError(noiseMessage);
      setNotice("");
      return;
    }
    const additions = result.matches.map((item) => ({ ...item, lineId: ++nextLine.current }));
    setItems((current) => [...current, ...additions]);
    setError("");
    setNotice(
      `${additions.length} ${t("items job card mein add hue", "items added to your job card")}`,
    );
    if (/activa|एक्टिवा/i.test(text)) setVehicle("Honda Activa 6G");
    else if (/splendor|स्प्लेंडर/i.test(text)) setVehicle("Hero Splendor");
    else if (/swift|स्विफ्ट/i.test(text)) setVehicle("Maruti Suzuki Swift");
  }

  function clearCard() {
    if (recognition.current) {
      recognition.current.onend = null;
      recognition.current.onresult = null;
      recognition.current.abort();
      recognition.current = null;
    }
    setListening(false);
    setItems([]); setTranscript(""); setError("");
    setNotice("Job card cleared"); setClearOpen(false); draft.current = null;
  }

  function sendEstimate() {
    if (sending.current || !items.length || !ready || !/^\d{10,15}$/.test(phone.replace(/\D/g, ""))) return;
    sending.current = true;
    setSendError("");
    try {
      const signature = JSON.stringify({ customer, phone, vehicle, items });
      if (draft.current?.signature !== signature) draft.current = { signature, id: newId("BM") };
      const currentDraft = draft.current;
      if (!currentDraft) return;
      const saved = saveBill(createBill(currentDraft.id, customer, phone, vehicle, items));
      let opened = false;
      try {
        const popup = window.open("about:blank", "_blank");
        if (popup) {
          popup.opener = null;
          popup.location.href = estimateLink(saved.vehicle, saved.customer, saved.phone, saved.items.map((item) => ({ ...item, keywords: [] })));
          opened = true;
        }
      } catch { opened = false; }
      setShareStatus(saved.id, opened ? "WhatsApp Opened" : "WhatsApp Blocked");
      if (!opened) {
        setSendError("Bill saved as Pending. WhatsApp was blocked; allow pop-ups and retry. No delivery is confirmed.");
        return;
      }
      clearCard(); setEstimateOpen(false);
      setNotice("Estimate saved · WhatsApp opened · Payment pending");
    } catch (error) {
      setSendError(error instanceof Error ? error.message : "Unable to save the estimate. Your job card is unchanged.");
    } finally { sending.current = false; }
  }

  function toggleMic() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const speechWindow = window as SpeechWindow;
    const Speech = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Speech) {
      setError(noiseMessage);
      return;
    }
    const instance = new Speech();
    recognition.current = instance;
    instance.lang = "hi-IN";
    instance.interimResults = true;
    instance.continuous = false;
    let spoken = "";
    let failed = false;
    instance.onresult = (event) => {
      spoken = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ");
      setTranscript(spoken);
    };
    instance.onerror = () => {
      failed = true;
      setError(noiseMessage);
      setListening(false);
    };
    instance.onend = () => {
      setListening(false);
      recognition.current = null;
      if (!failed && spoken.trim()) applyText(spoken);
      else if (!failed) setError(noiseMessage);
    };
    setError("");
    setNotice("");
    setTranscript("");
    try {
      instance.start();
      setListening(true);
    } catch {
      setError(noiseMessage);
      setListening(false);
    }
  }

  const mic = (
    <Button
      className="mic-button w-full gap-4 font-display text-base font-semibold"
      onClick={toggleMic}
      aria-pressed={listening}
    >
      {listening ? <Square /> : <Mic />}
      <span>
        {listening ? t("Listening… Tap to stop", "Listening… Tap to stop") : "Tap & Speak Repair"}
      </span>
      <span className="ml-auto hidden rounded border border-primary-foreground/20 px-2 py-1 text-[10px] font-normal sm:block">
        HI-IN
      </span>
    </Button>
  );

  return (
    <div className="app-shell">
      <GarageHeader>
          <div className="flex items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2">
              <Languages size={15} className="hidden text-muted-foreground sm:block" />
              <div
                className="flex rounded-md border border-border bg-background p-1"
                role="group"
                aria-label="Language"
              >
                <Button
                  variant={!english ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  onClick={() => setEnglish(false)}
                  aria-pressed={!english}
                >
                  Hinglish / Hindi
                </Button>
                <Button
                  variant={english ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  onClick={() => setEnglish(true)}
                  aria-pressed={english}
                >
                  English
                </Button>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => setRateOpen(true)}
              className="h-10 px-3"
              title="View and edit Garage Rate Card"
            >
              <ReceiptText />
              <span className="hidden sm:inline">Garage Rate Card</span>
            </Button>
          </div>
      </GarageHeader>

      <main className="workspace main-workspace pt-8 sm:pt-10">
        {storageError && <p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-card p-3 text-sm text-destructive">{storageError}</p>}
        <div className="mb-7 flex items-start justify-between gap-3">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] tracking-[1.6px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> GARAGE WORKSPACE
            </div>
            <h1 className="font-display text-3xl font-semibold">
              {t("Active job card", "Active job card")}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(
                "Haath kaam pe. Job card awaaz se.",
                "Hands on the repair. Your voice on the job card.",
              )}
            </p>
          </div>
          <div className="mt-6 flex items-center gap-2 rounded-md border border-success/20 bg-success-muted px-3 py-1.5 text-xs text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            {t("In progress", "In progress")}
          </div>
        </div>
        <section className="job-surface" aria-label="Digital job card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <ClipboardList size={17} className="text-primary" />
              <span className="text-sm font-semibold">
                Job card{" "}
                <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                  #JC-001
                </span>
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              disabled={!items.length}
              onClick={() => setClearOpen(true)}
              className="gap-1.5 text-xs text-muted-foreground"
            >
              <Trash2 size={13} />
              Clear Cart
            </Button>
          </div>
          <div className="grid gap-5 border-b border-border p-5 sm:grid-cols-3 sm:p-6">
            <label className="relative block">
              <span className="mb-2 block text-[11px] font-medium text-muted-foreground">
                {t("Vehicle model", "Vehicle model")}
              </span>
              <CarFront className="field-icon" />
              <Input
                className="h-11 bg-background pl-10 text-sm"
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
              />
            </label>
            <label className="relative block">
              <span className="mb-2 block text-[11px] font-medium text-muted-foreground">
                {t("Customer name", "Customer name")}
              </span>
              <UserRound className="field-icon" />
              <Input
                className="h-11 bg-background pl-10 text-sm"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              />
            </label>
            <label className="relative block">
              <span className="mb-2 block text-[11px] font-medium text-muted-foreground">
                {t("Customer phone", "Customer phone")}
              </span>
              <Phone className="field-icon" />
              <Input
                type="tel"
                className="h-11 bg-background pl-10 text-sm"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
          </div>
          <table className="job-table">
            <thead>
              <tr>
                <th>Part / service name</th>
                <th>Type</th>
                <th>Price (₹)</th>
                <th>
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.lineId}>
                  <td>
                    <span className="mr-3 hidden font-mono text-xs text-muted-foreground sm:inline">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {item.name}
                  </td>
                  <td>
                    <span
                      className={`rounded px-2 py-1 text-[10px] ${item.type === "Part" ? "bg-primary-muted text-primary" : "bg-success-muted text-success"}`}
                    >
                      {item.type}
                    </span>
                  </td>
                  <td className="font-mono">{rupees(item.price)}</td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${item.name}`}
                      title={`Remove ${item.name}`}
                      onClick={() =>
                        setItems((current) => current.filter((row) => row.lineId !== item.lineId))
                      }
                    >
                      <X size={14} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && (
            <div className="flex min-h-52 flex-col items-center justify-center gap-3 py-8">
              <div className="empty-icon">
                <CarFront size={35} strokeWidth={1.3} />
                <Wrench className="small-wrench" size={28} />
              </div>
              <div className="mt-1 text-sm font-medium">
                No items added yet.
              </div>
              <div className="text-xs text-muted-foreground">
                Start speaking to add repair items.
              </div>
            </div>
          )}
          <div className="grid border-t border-border sm:grid-cols-[1fr_340px]">
            <div className="flex items-end gap-2 p-5 text-xs text-muted-foreground sm:p-6">
              <ShieldCheck size={15} />
              <span>
                {t(
                  "Aapke garage ke rates. Koi extra charges nahi.",
                  "Your garage rates. No extra charges.",
                )}
              </span>
            </div>
            <div className="px-5 pb-5 pt-2 sm:border-l sm:border-border sm:p-6">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>
                  Subtotal <span className="text-xs">({items.length} items)</span>
                </span>
                <span className="font-mono">{rupees(total)}</span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm font-semibold">Grand total</span>
                <strong className="font-display text-3xl text-foreground" aria-live="polite">
                  {rupees(total)}
                </strong>
              </div>
            </div>
          </div>
        </section>
        <div className="mt-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCheck size={15} className="text-success" />
            {t("Estimate ready, customer happy.", "A clear estimate. A happy customer.")}
          </span>
          <Button
            variant="whatsapp"
            className="h-12 w-full gap-2 px-6 font-semibold sm:w-auto"
            disabled={!items.length}
            onClick={() => { setSendError(""); setEstimateOpen(true); }}
          >
            <MessageCircle size={19} />
            Send Estimate on WhatsApp
            <ArrowUpRight size={16} />
          </Button>
        </div>
      </main>

      <section
        className={`voice-dock ${listening ? "listening" : ""}`}
        aria-label="Voice repair assistant"
      >
        <div className="workspace">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio size={15} className="text-primary" />
              <h2 className="font-display text-sm font-semibold">
                {t("Bolke dekho.", "Your voice, on the job.")}
              </h2>
            </div>
            <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span
                className={`h-1.5 w-1.5 rounded-full ${listening ? "bg-primary" : "bg-success"}`}
              />
              {listening ? "LISTENING" : "VOICE READY"}
            </span>
          </div>
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-center gap-2 rounded-md border border-primary/30 bg-primary-muted p-3 text-xs text-primary"
            >
              <CircleHelp size={16} />
              {error}
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto h-6 w-6"
                aria-label="Dismiss message"
                onClick={() => setError("")}
              >
                <X />
              </Button>
            </div>
          )}
          <div className="grid items-start gap-4 sm:grid-cols-[1fr_340px]">
            <div className="transcript" aria-live="polite">
              <Waveform />
              <div>
                <div className="mb-1 text-[9px] tracking-[1.3px] text-muted-foreground">
                  LIVE TRANSCRIPT
                </div>
                <div
                  className={`text-sm ${transcript ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {transcript ||
                    (listening
                      ? t("Sun raha hoon…", "Listening…")
                      : t(
                          "“Activa ka brake pad badalna hai…”",
                          "“Change the brake pad on the Activa…”",
                        ))}
                </div>
              </div>
            </div>
            <div className="hidden sm:block">
              {mic}
              <div className="mt-3 flex justify-center gap-1.5 text-[10px] text-muted-foreground">
                <ShieldCheck size={12} />
                {t("Hindi, Marathi aur Hinglish", "Hindi, Marathi & Hinglish")}
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="shrink-0 text-[9px] tracking-[1px] text-muted-foreground">
              TRY A PRESET
            </span>
            <div className="h-px flex-1 bg-border" />
            <span role="status" className="flex items-center gap-1 text-[10px] text-success">
              {notice && <Check size={12} />}
              {notice}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
            {presets.map((preset) => (
              <Button
                key={preset.label}
                variant="preset"
                className="preset-button"
                onClick={() => {
                  if (listening) {
                    recognition.current?.abort();
                    recognition.current = null;
                    setListening(false);
                  }
                  applyText(preset.text);
                  setVehicle(preset.model);
                }}
              >
                <Mic />
                <span>“{preset.text}”</span>
              </Button>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-muted-foreground">
            <Wrench size={11} />
            Built for the garage. Made for the mistri.<span className="mx-1">·</span>
            <span>BolMistri</span>
          </div>
        </div>
      </section>
      <div className="mic-mobile-sticky sm:hidden">{mic}</div>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear job card?</DialogTitle>
            <DialogDescription>Are you sure you want to clear this job card?</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setClearOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={clearCard}><Trash2 />Clear Cart</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={rateOpen} onOpenChange={setRateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <ReceiptText className="text-primary" size={20} />
              Garage Rate Card
            </DialogTitle>
            <DialogDescription>
              {t("Aapke parts aur service ke rates", "Your parts and service rates")}
            </DialogDescription>
          </DialogHeader>
          <div className="rate-list">
            {rates.map((item) => (
              <div className="rate-row" key={item.id}>
                <div>
                  <div className="text-sm">{item.name}</div>
                  <div className="mt-1 text-[10px] text-muted-foreground">{item.type}</div>
                </div>
                <label className="relative">
                  <span className="sr-only">{item.name} price</span>
                  <IndianRupee size={12} className="absolute left-2 top-3 text-muted-foreground" />
                  <Input
                    type="number"
                    min={0}
                    max={999999}
                    step={1}
                    className="pl-6 font-mono text-sm"
                    value={item.price}
                    onChange={(e) => {
                      const price = Math.max(0, Math.min(999999, Number(e.target.value) || 0));
                      setRates((current) =>
                        current.map((rate) => (rate.id === item.id ? { ...rate, price } : rate)),
                      );
                    }}
                  />
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-primary"
                  aria-label={`Add ${item.name}`}
                  title={`Add ${item.name} to job card`}
                  onClick={() => {
                    setItems((current) => [...current, { ...item, lineId: ++nextLine.current }]);
                    setNotice(`${item.name} added`);
                  }}
                >
                  <Plus />
                </Button>
              </div>
            ))}
          </div>
          <Button onClick={() => setRateOpen(false)} className="mt-2">
            <Check />
            Done
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={estimateOpen} onOpenChange={setEstimateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <MessageCircle className="text-success" />
              Repair estimate
            </DialogTitle>
            <DialogDescription>
              {t("Customer ko bhejne ke liye taiyaar", "Ready to share with your customer")}
            </DialogDescription>
          </DialogHeader>
          <div className="border-y border-border py-4">
            <div className="font-display text-xl font-bold">
              BolMistri<span className="text-primary">.</span>
            </div>
            <div className="mt-3 space-y-1 text-sm">
              <p>{customer}</p>
              <p className="text-muted-foreground">{vehicle}</p>
              <p className="text-muted-foreground">{phone}</p>
            </div>
          </div>
          <div className="max-h-60 space-y-3 overflow-y-auto">
            {items.map((item) => (
              <div key={item.lineId} className="flex justify-between gap-4 text-sm">
                <div>
                  {item.name}
                  <span className="ml-2 text-[10px] text-muted-foreground">{item.type}</span>
                </div>
                <span className="shrink-0 font-mono">{rupees(item.price)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-border pt-4 font-semibold">
            <span>Grand total</span>
            <span className="font-display text-2xl">{rupees(total)}</span>
          </div>
          {!/^\d{10,15}$/.test(phone.replace(/\D/g, "")) && (
            <p className="text-xs text-destructive">Please enter a valid customer phone number.</p>
          )}
          <p className="text-xs text-muted-foreground">Payment pending · WhatsApp delivery is not confirmed.</p>
          {sendError && <p role="alert" className="text-sm text-destructive">{sendError}</p>}
          <Button variant="whatsapp" className="h-12" onClick={sendEstimate} disabled={!ready || !items.length || !/^\d{10,15}$/.test(phone.replace(/\D/g, ""))}>
            <MessageCircle />Send on WhatsApp<ArrowUpRight />
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
