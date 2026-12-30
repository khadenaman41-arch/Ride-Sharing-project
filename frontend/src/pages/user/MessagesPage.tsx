import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, MessageSquare, Send, ShieldBan } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import {
  getConversationMessages,
  getMyConversations,
  markMessagesRead,
  sendMessage,
} from "../../services/api";
import { supabase } from "../../lib/supabase";
import { EmptyState } from "../../components/shared/StatusUI";
import { cn, formatTimeOnly, getErrorMessage } from "../../lib/utils";

export function MessagesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const { data: conversations = [] } = useQuery({
    queryKey: ["conversations", user?.id],
    queryFn: () => getMyConversations(user!.id),
    enabled: Boolean(user?.id),
  });

  useEffect(() => {
    if (!selectedConvId && conversations.length > 0) {
      setSelectedConvId(conversations[0].id);
    }
  }, [conversations, selectedConvId]);

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", selectedConvId],
    queryFn: () => getConversationMessages(selectedConvId!),
    enabled: Boolean(selectedConvId),
  });

  // Mark incoming messages read when opening a conversation
  useEffect(() => {
    if (!selectedConvId || !user) return;
    markMessagesRead(selectedConvId).catch(() => {});
  }, [selectedConvId, messages.length, user]);

  // Subscribe to Realtime message inserts & updates
  useEffect(() => {
    if (!selectedConvId) return;
    const channel = supabase
      .channel(`messages:${selectedConvId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${selectedConvId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["messages", selectedConvId] });
          qc.invalidateQueries({ queryKey: ["conversations", user?.id] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedConvId, qc, user?.id]);

  const activeConv = conversations.find((c: any) => c.id === selectedConvId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConvId || !user || !draft.trim()) return;
    setSending(true);
    try {
      await sendMessage(selectedConvId, user.id, draft);
      setDraft("");
      qc.invalidateQueries({ queryKey: ["messages", selectedConvId] });
    } catch (err) {
      toast({ variant: "error", title: "Could not send message", description: getErrorMessage(err) });
    } finally {
      setSending(false);
    }
  };

  const handleBlockOther = async () => {
    if (!user || !activeConv?.other_user?.id) return;
    const { error } = await supabase.from("blocked_users").insert({
      blocker_id: user.id,
      blocked_id: activeConv.other_user.id,
      reason: "Blocked from chat",
    });
    if (error) {
      toast({ variant: "error", title: "Block failed", description: error.message });
    } else {
      toast({ variant: "info", title: "User blocked", description: "They can no longer message or book with you." });
    }
  };

  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-6 w-6" />}
        title="No active conversations"
        description="Conversations open automatically once a ride booking is accepted."
      />
    );
  }

  return (
    <div className="card grid min-h-[540px] overflow-hidden md:grid-cols-3">
      {/* Conversation List */}
      <div className="border-r border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40">
        <div className="border-b border-slate-200 p-4 font-bold text-navy-800 dark:border-slate-800 dark:text-slate-100">Conversations</div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {conversations.map((c: any) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedConvId(c.id)}
              className={cn(
                "w-full p-4 text-left transition hover:bg-white dark:hover:bg-slate-800/70",
                c.id === selectedConvId && "border-l-4 border-navy-700 bg-white dark:border-navy-400 dark:bg-slate-800/90",
              )}
            >
              <p className="font-semibold text-slate-900 dark:text-slate-100">{c.other_user?.full_name ?? "Co-Traveller"}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {c.rides?.origin_name} → {c.rides?.destination_name}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Pane */}
      <div className="flex flex-col md:col-span-2">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <p className="font-bold text-navy-800 dark:text-slate-100">{activeConv?.other_user?.full_name ?? "Chat"}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeConv?.rides?.origin_name} → {activeConv?.rides?.destination_name}
            </p>
          </div>
          <button
            type="button"
            onClick={handleBlockOther}
            className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
          >
            <ShieldBan className="h-3.5 w-3.5" /> Block User
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[400px]">
          {messages.map((m) => {
            const mine = m.sender_id === user?.id;
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm",
                    mine ? "bg-navy-700 text-white dark:bg-navy-500" : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100",
                  )}
                >
                  <p>{m.body}</p>
                  <div
                    className={cn(
                      "mt-1 flex items-center justify-end gap-1 text-[10px]",
                      mine ? "text-slate-300 dark:text-slate-200" : "text-slate-500 dark:text-slate-400",
                    )}
                  >
                    <span>{formatTimeOnly(m.created_at)}</span>
                    {mine && <CheckCheck className={cn("h-3 w-3", m.read_at ? "text-emerald-400" : "text-slate-400 dark:text-slate-300")} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-200 p-4 dark:border-slate-800">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a message..."
            className="input-field flex-1"
          />
          <button type="submit" disabled={sending || !draft.trim()} className="btn-primary">
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
