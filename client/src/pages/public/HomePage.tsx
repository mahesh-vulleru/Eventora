import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

export const HomePage: React.FC = () => {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.18),transparent_60%)]" />

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Discover. Book. Experience.
          </span>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Unforgettable Events,{' '}
            <span className="gradient-text">Effortless Ticketing</span>
          </h1>

          <p className="mt-6 text-base text-slate-300 sm:text-lg">
            Eventora connects attendees, organizers, and administrators in one unified platform
            with real-time inventory, QR ticket validation, and seamless payments.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-95"
            >
              Explore Events
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3 text-sm font-semibold text-slate-200 hover:border-indigo-500/40 hover:text-white"
            >
              Open Dashboard Demo
            </Link>
          </div>
        </motion.div>

        <div className="mt-20 grid gap-6 sm:grid-cols-3">
          <div className="glass-card rounded-2xl p-6">
            <Calendar className="h-6 w-6 text-indigo-400" />
            <h3 className="mt-4 text-lg font-semibold text-white">Curated Discovery</h3>
            <p className="mt-2 text-sm text-slate-400">
              Browse concerts, tech summits, workshops, and local experiences by category.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-6">
            <Ticket className="h-6 w-6 text-purple-400" />
            <h3 className="mt-4 text-lg font-semibold text-white">Instant QR Tickets</h3>
            <p className="mt-2 text-sm text-slate-400">
              Fast checkout with Razorpay foundation and cryptographic QR check-in codes.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-6">
            <ShieldCheck className="h-6 w-6 text-cyan-400" />
            <h3 className="mt-4 text-lg font-semibold text-white">Multi-Role Control</h3>
            <p className="mt-2 text-sm text-slate-400">
              Dedicated dashboards for Customers, Organizers, and Platform Administrators.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

