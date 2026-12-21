'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, X, Send, Sparkles, MessageSquare, AlertCircle, CheckCircle2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { validateContact, type ContactFields } from '@/lib/contact-validation';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_SENT = 12;

const suggestedPrompts = [
    "What is Chamika's tech stack?",
    "Tell me about his SLT internship",
    "Tell me about SLTMGames",
    "What is MindStack?",
    "What projects has he built?",
    "How does his mechanic background help in coding?",
    "Is he open to job opportunities?",
    "Where is Chamika studying?",
    "How can I contact him?"
];

export default function AIChatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([
        {
            id: 'welcome',
            role: 'assistant',
            content: "Welcome to **ChamikaZ_AI**. I am your cybernetic interface. Ask me anything about Chamika's experience, education, or tech stack.",
            timestamp: new Date()
        }
    ]);
    const [inputValue, setInputValue] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showRipple, setShowRipple] = useState(true);
    const [emailStatus, setEmailStatus] = useState<null | 'sending' | 'success' | 'error'>(null);
    const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
    const [pendingEmail, setPendingEmail] = useState<ContactFields | null>(null);
    const [pendingEmailError, setPendingEmailError] = useState<string | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const sendingEmailRef = useRef(false);

    // Stop pulsing ripple after the user interacts
    const handleOpenToggle = () => {
        setIsOpen(!isOpen);
        setShowRipple(false);
        setError(null);
    };

    // Scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (isOpen) {
            scrollToBottom();
            setTimeout(() => inputRef.current?.focus(), 300);
        }
    }, [isOpen, messages, pendingEmail]);

    useEffect(() => {
        const handleCloseChatbot = () => setIsOpen(false);
        window.addEventListener('close-chatbot', handleCloseChatbot);
        return () => window.removeEventListener('close-chatbot', handleCloseChatbot);
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [isOpen]);

    const handleConfirmSendEmail = async () => {
        if (!pendingEmail || sendingEmailRef.current) return;

        const trimmed: ContactFields = {
            user_name: pendingEmail.user_name.trim(),
            user_email: pendingEmail.user_email.trim(),
            message: pendingEmail.message.trim(),
        };

        const validationErrors = validateContact(trimmed);
        const firstError = Object.values(validationErrors).find(Boolean);
        if (firstError) {
            setPendingEmailError(firstError);
            return;
        }

        sendingEmailRef.current = true;
        setPendingEmailError(null);
        setEmailFeedback(null);
        setEmailStatus('sending');

        try {
            const { default: emailjs } = await import('@emailjs/browser');
            await emailjs.send(
                'service_mz488cd',
                'template_j1ia91i',
                {
                    user_name: trimmed.user_name,
                    user_email: trimmed.user_email,
                    message: trimmed.message,
                },
                {
                    publicKey: 'PNeYKrOGJd3zQ3U-U',
                    limitRate: { id: 'portfolio-chatbot', throttle: 30000 },
                }
            );
            setPendingEmail(null);
            setEmailStatus('success');
            setEmailFeedback("Transmission confirmed. Message logged to Chamika's inbox!");
        } catch (err: unknown) {
            console.error('EmailJS Chatbot Error:', err);
            const status = err && typeof err === 'object' && 'status' in err ? Number(err.status) : 0;
            setEmailStatus('error');
            setEmailFeedback(
                status === 429
                    ? 'Please wait 30 seconds before sending another message.'
                    : 'Transmission failed. Check connection or retry.'
            );
        } finally {
            sendingEmailRef.current = false;
            setTimeout(() => {
                setEmailStatus(null);
                setEmailFeedback(null);
            }, 6000);
        }
    };

    const handleCancelPendingEmail = () => {
        setPendingEmail(null);
        setPendingEmailError(null);
    };

    const handleSendMessage = async (textToSend: string) => {
        const text = textToSend.trim();
        if (!text || text.length > MAX_MESSAGE_LENGTH) return;

        const userMsg: Message = {
            id: `msg-${Date.now()}-${Math.random()}`,
            role: 'user',
            content: text,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMsg]);
        setInputValue('');
        setLoading(true);
        setError(null);

        try {
            // Exclude synthetic welcome message and bound history size
            const history = [...messages, userMsg]
                .filter(msg => msg.id !== 'welcome')
                .slice(-MAX_HISTORY_SENT)
                .map(msg => ({
                    role: msg.role,
                    content: msg.content
                }));

            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: history })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || 'Failed to establish uplink.');
            }

            let rawResponse = typeof data.response === 'string' ? data.response : '';
            let emailDraft: ContactFields | null = null;

            // Pattern: [DRAFT_EMAIL:{"user_name":"...","user_email":"...","message":"..."}]
            // (Accepts legacy SEND_EMAIL tag as draft only — never auto-sends.)
            const emailRegex = /\[(?:DRAFT_EMAIL|SEND_EMAIL):(\{[\s\S]*?\})\]/;
            const match = rawResponse.match(emailRegex);
            if (match) {
                try {
                    const parsed: unknown = JSON.parse(match[1]);
                    if (
                        parsed &&
                        typeof parsed === 'object' &&
                        typeof (parsed as ContactFields).user_name === 'string' &&
                        typeof (parsed as ContactFields).user_email === 'string' &&
                        typeof (parsed as ContactFields).message === 'string'
                    ) {
                        emailDraft = {
                            user_name: (parsed as ContactFields).user_name,
                            user_email: (parsed as ContactFields).user_email,
                            message: (parsed as ContactFields).message,
                        };
                    }
                } catch (e) {
                    console.error("Failed to parse EmailJS draft payload from bot response:", e);
                } finally {
                    rawResponse = rawResponse.replace(emailRegex, '').trim();
                }
            }

            const aiMsg: Message = {
                id: `msg-${Date.now()}-${Math.random()}`,
                role: 'assistant',
                content: rawResponse,
                timestamp: new Date()
            };

            setMessages(prev => [...prev, aiMsg]);

            if (emailDraft) {
                setPendingEmail(emailDraft);
                setPendingEmailError(null);
            }
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Transmission failed. Mainframe connection lost.');
        } finally {
            setLoading(false);
        }
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleSendMessage(inputValue);
    };

    return (
        <div className="fixed bottom-6 left-6 md:bottom-8 md:left-8 z-[90] font-sans">
            {/* Chat Trigger Button */}
            <motion.button
                onClick={handleOpenToggle}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className={`relative w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all duration-300 ${
                    isOpen 
                        ? 'bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                        : 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:shadow-[0_0_30px_rgba(37,99,235,0.6)]'
                }`}
                title="Chat with ChamikaZ_AI"
            >
                {/* Radar/Ripple Ring */}
                {showRipple && !isOpen && (
                    <span className="absolute inset-0 rounded-full border border-blue-500 animate-ping opacity-60 pointer-events-none" />
                )}
                
                <AnimatePresence mode="wait">
                    {isOpen ? (
                        <motion.div
                            key="close-icon"
                            initial={{ rotate: -90, opacity: 0 }}
                            animate={{ rotate: 0, opacity: 1 }}
                            exit={{ rotate: 90, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <X size={24} />
                        </motion.div>
                    ) : (
                        <motion.div
                            key="chat-icon"
                            initial={{ rotate: 90, opacity: 0 }}
                            animate={{ rotate: 0, opacity: 1 }}
                            exit={{ rotate: -90, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="relative"
                        >
                            <Bot size={24} />
                            <Sparkles size={10} className="absolute -top-1 -right-1 text-cyan-300 animate-pulse" />
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.button>

            {/* Chat Panel Box */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9, originX: 0, originY: 1 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 50, scale: 0.9 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                        className="absolute bottom-20 left-0 w-[calc(100vw-3rem)] sm:w-[380px] h-[500px] md:h-[550px] flex flex-col pointer-events-auto"
                    >
                        <div className="h-full flex flex-col rounded-3xl overflow-hidden bg-[#06080f]/95 backdrop-blur-2xl border border-blue-500/25 shadow-[0_15px_40px_rgba(0,0,0,0.9)]">
                            {/* Panel Header */}
                            <div className="bg-black px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="relative">
                                        <div className="w-9 h-9 rounded-xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
                                            <Bot size={18} className="animate-pulse" />
                                        </div>
                                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-black rounded-full" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-mono font-bold text-white tracking-wider">ChamikaZ_AI</div>
                                        <div className="text-[10px] font-mono text-blue-400/80 uppercase tracking-widest font-bold">AI Mainframe uplink</div>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => setIsOpen(false)}
                                    className="text-gray-500 hover:text-white hover:bg-white/5 p-1.5 rounded-lg transition-colors cursor-pointer"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Chat Content Body */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent">
                                {messages.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={`flex flex-col max-w-[85%] ${
                                            msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                                        }`}
                                    >
                                        <div
                                            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-lg ${
                                                msg.role === 'user'
                                                    ? 'bg-blue-600 text-white rounded-br-none'
                                                    : 'bg-white/5 border border-white/10 text-gray-300 rounded-bl-none prose prose-invert max-w-none prose-sm'
                                            }`}
                                        >
                                            {msg.role === 'assistant' ? (
                                                <ReactMarkdown 
                                                    remarkPlugins={[remarkGfm]}
                                                    components={{
                                                        p: ({ children }) => <p className="mb-0 leading-relaxed">{children}</p>,
                                                        a: ({ href, children }) => (
                                                            <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-400 underline hover:text-blue-300 transition-colors">
                                                                {children}
                                                            </a>
                                                        ),
                                                        ul: ({ children }) => <ul className="list-disc pl-4 space-y-1 my-2">{children}</ul>,
                                                        ol: ({ children }) => <ol className="list-decimal pl-4 space-y-1 my-2">{children}</ol>,
                                                        li: ({ children }) => <li className="text-gray-300">{children}</li>,
                                                        code: ({ children }) => <code className="bg-white/10 text-cyan-300 px-1 py-0.5 rounded font-mono text-xs">{children}</code>
                                                    }}
                                                >
                                                    {msg.content}
                                                </ReactMarkdown>
                                            ) : (
                                                msg.content
                                            )}
                                        </div>
                                        <span className="text-[9px] text-gray-500/80 font-mono mt-1 px-1">
                                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                ))}

                                {/* Typing indicator */}
                                {loading && (
                                    <div className="mr-auto items-start max-w-[85%] flex flex-col">
                                        <div className="bg-white/5 border border-white/10 rounded-2xl rounded-bl-none px-4 py-3 text-sm text-gray-400 flex items-center gap-2">
                                            <span className="font-mono text-xs uppercase tracking-widest text-blue-400 animate-pulse">Syncing mainframe</span>
                                            <div className="flex gap-1">
                                                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Error alert */}
                                {error && (
                                    <div className="w-full flex items-center gap-2 text-xs text-red-400 bg-red-950/20 border border-red-500/20 rounded-xl p-3">
                                        <AlertCircle size={14} className="shrink-0" />
                                        <span className="font-mono">{error}</span>
                                    </div>
                                )}

                                {/* Pending Email Confirmation Card */}
                                {pendingEmail && (
                                    <div className="w-full rounded-xl border border-blue-500/30 bg-blue-950/20 p-3.5 space-y-2.5 text-xs">
                                        <p className="font-mono text-[10px] uppercase tracking-widest text-blue-300 font-bold">
                                            Review message before sending
                                        </p>
                                        <dl className="space-y-1.5 text-gray-300 break-words">
                                            <div>
                                                <dt className="text-[10px] font-mono text-gray-500">Name</dt>
                                                <dd className="text-white">{pendingEmail.user_name}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] font-mono text-gray-500">Email</dt>
                                                <dd className="text-white">{pendingEmail.user_email}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] font-mono text-gray-500">Message</dt>
                                                <dd className="text-gray-200 whitespace-pre-wrap">{pendingEmail.message}</dd>
                                            </div>
                                        </dl>
                                        {pendingEmailError && (
                                            <div className="flex items-center gap-1.5 text-[11px] text-red-400">
                                                <AlertCircle size={12} className="shrink-0" />
                                                <span>{pendingEmailError}</span>
                                            </div>
                                        )}
                                        <div className="flex gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={handleConfirmSendEmail}
                                                disabled={emailStatus === 'sending'}
                                                className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold transition-colors cursor-pointer"
                                            >
                                                {emailStatus === 'sending' ? 'Sending...' : 'Confirm & Send'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleCancelPendingEmail}
                                                disabled={emailStatus === 'sending'}
                                                className="py-2 px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-gray-300 transition-colors cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* EmailJS Status Alert */}
                                {emailStatus === 'sending' && (
                                    <div className="w-full flex items-center gap-2 text-xs text-blue-400 bg-blue-950/20 border border-blue-500/20 rounded-xl p-3">
                                        <div className="w-3.5 h-3.5 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin shrink-0" />
                                        <span className="font-mono">Transmitting message via EmailJS secure link...</span>
                                    </div>
                                )}
                                {emailStatus === 'success' && (
                                    <div className="w-full flex items-center gap-2 text-xs text-green-400 bg-green-950/20 border border-green-500/20 rounded-xl p-3 animate-pulse">
                                        <CheckCircle2 size={14} className="shrink-0 text-green-400" />
                                        <span className="font-mono">{emailFeedback || "Transmission confirmed. Message logged to Chamika's inbox!"}</span>
                                    </div>
                                )}
                                {emailStatus === 'error' && (
                                    <div className="w-full flex items-center gap-2 text-xs text-red-400 bg-red-950/20 border border-red-500/20 rounded-xl p-3">
                                        <AlertCircle size={14} className="shrink-0" />
                                        <span className="font-mono">{emailFeedback || 'Transmission failed. Check connection or retry.'}</span>
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>

                            {/* Suggested Queries */}
                            {!loading && (
                                <div className="px-6 pb-2 pt-1 shrink-0">
                                    <p className="text-[9px] font-mono text-gray-600 uppercase tracking-widest mb-2 font-bold">Suggested transmissions:</p>
                                    <div className="flex gap-2 overflow-x-auto items-center [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] py-1">
                                        {suggestedPrompts.map((prompt) => (
                                            <button
                                                key={prompt}
                                                onClick={() => handleSendMessage(prompt)}
                                                className="text-[10px] font-mono text-blue-400 hover:text-white bg-blue-400/5 hover:bg-blue-600/20 border border-blue-400/20 hover:border-blue-400/50 px-2.5 py-1 rounded-lg transition-all text-left cursor-pointer shrink-0"
                                            >
                                                {prompt}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Panel Input Form Footer */}
                            <form 
                                onSubmit={handleFormSubmit} 
                                className="p-4 border-t border-white/10 flex gap-2 items-center bg-black shrink-0"
                            >
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    maxLength={MAX_MESSAGE_LENGTH}
                                    placeholder="Transmit query..."
                                    disabled={loading}
                                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500 focus:bg-white/[0.08] transition-all placeholder:text-gray-600 disabled:opacity-50"
                                />
                                <button
                                    type="submit"
                                    disabled={loading || !inputValue.trim()}
                                    className="p-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:bg-neutral-800 disabled:text-neutral-600 transition-colors cursor-pointer shrink-0"
                                >
                                    <Send size={14} />
                                </button>
                            </form>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
