import { useState } from "react";
import { Mail, MapPin, Send } from "lucide-react";
import { useToast } from "../../app/providers/ToastProvider";

export function ContactPage() {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      variant: "success",
      title: "Message received",
      description: "Thank you for contacting SafarSaathi support. We will respond via email.",
    });
    setName("");
    setEmail("");
    setMessage("");
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <h1 className="text-[28px] font-medium text-slate-900 dark:text-slate-100 sm:text-[34px]">Contact SafarSaathi</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Questions about verification, ride disputes, or Indore community routes? Reach out to our team.
          </p>
          <div className="mt-6 space-y-4 text-sm text-slate-700 dark:text-slate-300">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 stroke-[1.5] text-slate-500 dark:text-slate-400" />
              <span>support@safarsaathi.example.com</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 stroke-[1.5] text-slate-500 dark:text-slate-400" />
              <span>Indore Operations Hub, Madhya Pradesh, India</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4 p-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Your name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="input-field mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Message</label>
            <textarea rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} className="input-field mt-1" />
          </div>
          <button type="submit" className="btn-primary w-full">
            <Send className="h-4 w-4 stroke-[1.5]" /> Send inquiry
          </button>
        </form>
      </div>
    </div>
  );
}
