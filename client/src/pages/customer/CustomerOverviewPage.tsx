import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Code2,
  Grid2x2,
  Music,
  Palette,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CustomerWelcomeCard } from '@/components/customer/CustomerWelcomeCard';
import { FeaturedEventsSection } from '@/components/customer/FeaturedEventsSection';
import { RecentlyViewedEventsSection } from '@/components/customer/RecentlyViewedEventsSection';
import { RecommendedEventsSection } from '@/components/customer/RecommendedEventsSection';
import { UpcomingEventsSection } from '@/components/customer/UpcomingEventsSection';
import { EVENT_IMAGES } from '@/config/eventImages';

const CATEGORIES = [
  { label: 'Music', icon: Music, image: EVENT_IMAGES.music },
  { label: 'Tech', icon: Code2, image: EVENT_IMAGES.tech },
  { label: 'Workshop', icon: Sparkles, image: EVENT_IMAGES.workshop },
  { label: 'Cultural', icon: Palette, image: EVENT_IMAGES.cultural },
  { label: 'Sports', icon: Trophy, image: EVENT_IMAGES.sports },
  { label: 'More', icon: Grid2x2, image: EVENT_IMAGES.art },
];

export const CustomerOverviewPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(searchQuery.trim() ? `/events?search=${encodeURIComponent(searchQuery.trim())}` : '/events');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-10"
    >
      <CustomerWelcomeCard />

      <section className="editorial-card overflow-hidden rounded-3xl">
        <div className="grid items-center lg:grid-cols-12">
          <div className="min-w-0 p-6 sm:p-10 lg:col-span-6 space-y-5">
            <h1 className="text-[clamp(1.85rem,3.5vw,3rem)] font-bold leading-[1.12] text-[#1A1A1A] break-words">
              Find Events That Inspire You
            </h1>
            <p className="text-sm text-[#5E5A52] sm:text-base">
              Concerts, Tech Talks, Workshops, Fests and more — all in one place.
            </p>
            <form onSubmit={handleSearch} className="flex items-center gap-2 rounded-2xl border border-[#E5DEC9] bg-[#FAF6EE] p-1.5">
              <Search className="ml-3 h-4 w-4 shrink-0 text-[#5E5A52]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events, venues, or artists"
                className="w-full bg-transparent px-2 py-2 text-sm text-[#1A1A1A] placeholder:text-[#5E5A52] outline-none"
              />
              <button
                type="submit"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#13293D] text-white transition-transform hover:scale-105"
                aria-label="Search events"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="relative aspect-[16/10] w-full lg:col-span-6 lg:aspect-auto lg:h-80 overflow-hidden bg-[#13293D]">
            <img
              src={EVENT_IMAGES.heroConcert}
              alt="Live outdoor concert stage"
              onError={(e) => {
                e.currentTarget.src = EVENT_IMAGES.fallback;
              }}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          return (
            <Link
              key={cat.label}
              to={`/categories?category=${encodeURIComponent(cat.label.toLowerCase())}`}
              className="editorial-card group flex flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center transition-all hover:-translate-y-0.5 hover:border-[#C26D4A]/50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF6EE] text-[#1B3B2B] group-hover:bg-[#1B3B2B] group-hover:text-white transition-colors">
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-xs font-semibold text-[#1A1A1A]">{cat.label}</span>
            </Link>
          );
        })}
      </section>

      <FeaturedEventsSection />

      <RecommendedEventsSection />

      <RecentlyViewedEventsSection />

      <UpcomingEventsSection />
    </motion.div>
  );
};
