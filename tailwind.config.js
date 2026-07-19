/** @type {import('tailwindcss').Config} */
// Noir Clinical × Noordzeemist — colors map to CSS variables in src/index.css.
// Solid Noordzeemist colors are RGB-triplet vars with <alpha-value>, so opacity
// modifiers work (bg-euca/10, border-apricot/40). The *-soft / eucatint /
// ap-border / line tokens are pre-mixed rgba — use them as-is, no /opacity.
module.exports = {
  darkMode: ["class"],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ---- shadcn semantic tokens (mapped onto Noordzeemist) ----
        border: 'var(--line)',
        input: 'rgb(var(--raised) / <alpha-value>)',
        ring: 'rgb(var(--euca) / <alpha-value>)',
        background: 'rgb(var(--mist) / <alpha-value>)',
        foreground: 'rgb(var(--ink) / <alpha-value>)',
        primary: {
          DEFAULT: 'rgb(var(--euca) / <alpha-value>)',
          foreground: 'rgb(var(--btn-ink) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'rgb(var(--dune) / <alpha-value>)',
          foreground: 'rgb(var(--ink) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'rgb(var(--terracotta) / <alpha-value>)',
          foreground: 'rgb(var(--btn-ink) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'rgb(var(--dune) / <alpha-value>)',
          foreground: 'rgb(var(--ink-soft) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--raised) / <alpha-value>)',
          foreground: 'rgb(var(--ink) / <alpha-value>)',
        },
        popover: {
          DEFAULT: 'rgb(var(--raised) / <alpha-value>)',
          foreground: 'rgb(var(--ink) / <alpha-value>)',
        },
        card: {
          DEFAULT: 'rgb(var(--sand) / <alpha-value>)',
          foreground: 'rgb(var(--ink) / <alpha-value>)',
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        // ---- Noordzeemist palette ----
        mist: 'rgb(var(--mist) / <alpha-value>)', // app background
        dune: 'rgb(var(--dune) / <alpha-value>)', // tint surfaces, chips, inactive fills
        sand: 'rgb(var(--sand) / <alpha-value>)', // card surface, tab bar
        raised: 'rgb(var(--raised) / <alpha-value>)', // elevated surface, inputs, popovers
        ink: 'rgb(var(--ink) / <alpha-value>)', // primary text
        'ink-soft': 'rgb(var(--ink-soft) / <alpha-value>)', // secondary text
        euca: 'rgb(var(--euca) / <alpha-value>)', // primary accent — zone HIGH
        'euca-deep': 'rgb(var(--euca-deep) / <alpha-value>)', // eyebrows, active tab, text on eucatint
        eucatint: 'var(--euca-tint)', // pre-mixed rgba — active pill, soft fills
        apricot: 'rgb(var(--apricot) / <alpha-value>)', // warm accent — zone MEDIUM
        'apricot-soft': 'var(--apricot-soft)', // pre-mixed rgba — warm tint fill
        'ap-deep': 'rgb(var(--ap-deep) / <alpha-value>)', // text/icons on apricot-soft
        'ap-border': 'var(--apricot-border)', // pre-mixed rgba — thin warm edge
        terracotta: 'rgb(var(--terracotta) / <alpha-value>)', // zone LOW (muted, never harsh red)
        'terracotta-soft': 'var(--terracotta-soft)', // pre-mixed rgba — low-zone tint fill
        'terra-deep': 'rgb(var(--terra-deep) / <alpha-value>)', // text/icons on terracotta-soft
        line: 'var(--line)', // pre-mixed rgba — hairlines
        btn: 'rgb(var(--btn-bg) / <alpha-value>)', // primary button fill (euca)
        'btn-ink': 'rgb(var(--btn-ink) / <alpha-value>)', // text on primary button
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '22px',
        xl: "calc(var(--radius) + 4px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xs: "calc(var(--radius) - 6px)",
      },
      boxShadow: {
        card: 'var(--shadow)',
        lift: 'var(--lift-shadow)',
        btn: '0 6px 14px -6px rgba(143, 180, 163, 0.45)', // euca glow under primary buttons
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      },
      lineHeight: {
        body: '1.5',
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "caret-blink": {
          "0%,70%,100%": { opacity: "1" },
          "20%,50%": { opacity: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "caret-blink": "caret-blink 1.25s ease-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
