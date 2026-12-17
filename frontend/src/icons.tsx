import {
  Baby, Banknote, Bike, Book, Briefcase, Building2, Bus, Car, Cat, CircleEllipsis, Coffee, Coins,
  CreditCard, Dog, Droplets, Dumbbell, Film, Flame, Fuel, Gamepad2, Gem, Gift, GraduationCap,
  HandCoins, Heart, HeartPulse, House, Landmark, Music, Package, Palette, Phone, PiggyBank, Pill,
  Plane, Popcorn, Repeat, Scissors, Shield, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sparkles,
  Receipt, Target, Train, TrendingUp, Tv, Utensils, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, "shopping-cart": ShoppingCart, home: House, zap: Zap, droplets: Droplets,
  wifi: Wifi, car: Car, "shopping-bag": ShoppingBag, "heart-pulse": HeartPulse, film: Film,
  repeat: Repeat, "graduation-cap": GraduationCap, plane: Plane, "circle-ellipsis": CircleEllipsis,
  "credit-card": CreditCard, smartphone: Smartphone, banknote: Banknote, landmark: Landmark,
  wallet: Wallet, coffee: Coffee, gift: Gift, baby: Baby, dog: Dog, cat: Cat, dumbbell: Dumbbell,
  shirt: Shirt, wrench: Wrench, fuel: Fuel, bus: Bus, train: Train, bike: Bike, music: Music,
  gamepad: Gamepad2, book: Book, briefcase: Briefcase, building: Building2, shield: Shield,
  pill: Pill, scissors: Scissors, popcorn: Popcorn, tv: Tv, phone: Phone, flame: Flame,
  heart: Heart, package: Package, palette: Palette, gem: Gem, coins: Coins, "hand-coins": HandCoins,
  "piggy-bank": PiggyBank, sparkles: Sparkles, "trending-up": TrendingUp, receipt: Receipt, target: Target,
};

export const INCOME_ICONS: Record<string, string> = {
  Salary: "briefcase", Benefits: "shield", Profits: "trending-up", Gifts: "gift", Miscellaneous: "coins",
};

export const INCOME_COLORS: Record<string, string> = {
  Salary: "#6366F1", Benefits: "#14B8A6", Profits: "#22C55E", Gifts: "#EC4899", Miscellaneous: "#F59E0B",
};

export const COLOR_CHOICES = [
  "#6366F1", "#8B5CF6", "#A855F7", "#EC4899", "#F43F5E", "#EF4444", "#F97316", "#F59E0B",
  "#EAB308", "#84CC16", "#22C55E", "#10B981", "#14B8A6", "#06B6D4", "#0EA5E9", "#3B82F6", "#64748B",
];

export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const C = ICONS[name] ?? CircleEllipsis;
  return <C size={size} className={className} strokeWidth={2} />;
}

/** A soft rounded tile with the icon in the category color. */
export function IconBadge({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="icon-badge"
      style={{ width: size, height: size, background: `${color}22`, color }}
    >
      <Icon name={name} size={Math.round(size * 0.48)} />
    </span>
  );
}
