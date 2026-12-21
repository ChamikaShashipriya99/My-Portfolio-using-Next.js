'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { FaWhatsapp } from 'react-icons/fa';

export default function FloatingWhatsApp() {
    return (
        <div className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-[80] flex flex-col items-end">
            <motion.a
                href="https://wa.me/94750471511"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat on WhatsApp (opens in a new tab)"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.95 }}
                transition={{
                    delay: 0.6,
                    type: 'spring',
                    stiffness: 260,
                    damping: 22,
                }}
                className="relative w-14 h-14 bg-[#25D366] text-white rounded-full flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:shadow-[0_10px_28px_rgba(37,211,102,0.35)] transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4"
                title="Chat on WhatsApp"
            >
                <FaWhatsapp size={28} aria-hidden="true" />
            </motion.a>
        </div>
    );
}
