import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

export const HomePage: React.FC = () => {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(201,164,92,0.14),transparent_60%)]" />

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A45C]/35 bg-[#C9A45C]/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A45C]">
            <Sparkles className="h-3.5 w-3.5" />
            Discover. Book. Experience.
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
            Curated Experiences,{' '}
            <span className="gradient-text italic">Effortless Prestige</span>
          </h1>

          <p className="mt-6 text-base text-[var(--text-muted)] sm:text-lg">
            Eventora connects discerning guests, premier organizers, and administrators in one
            unified luxury platform with live inventory, QR passes, and seamless checkout.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#C9A45C] to-[#9B7835] px-6 py-3 text-sm font-semibold text-[#101010] shadow-lg shadow-[#C9A45C]/25 hover:opacity-95"
            >
              Explore Events
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-[#C9A45C]/35 bg-transparent px-6 py-3 text-sm font-semibold hover:bg-[#C9A45C]/10"
            >
              Open Dashboard
            </Link>
          </div>
        </motion.div>

        <div className="mt-20 grid gap-6 sm:grid-cols-3">
          <div className="glass-card rounded-2xl p-6 transition-transform hover:-translate-y-0.5">
            <Calendar className="h-6 w-6 text-[#C9A45C]" />
            <h3 className="mt-4 text-lg font-semibold">Curated Discovery</h3>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Browse galas, concerts, summits, and private experiences by category.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-6 transition-transform hover:-translate-y-0.5">
            <Ticket className="h-6 w-6 text-[#C9A45C]" />
            <h3 className="mt-4 text-lg font-semibold">Instant QR Passes</h3>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Seamless Razorpay checkout and cryptographic QR check-in codes.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-6 transition-transform hover:-translate-y-0.5">
            <ShieldCheck className="h-6 w-6 text-[#C9A45C]" />
            <h3 className="mt-4 text-lg font-semibold">Multi-Role Control</h3>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Dedicated suites for Customers, Organizers, and Platform Administrators.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
