import { uid } from "./id";
import { DEFAULT_SETTINGS, type Page, type Snapshot } from "./types";

type Line = string | [string, number];

function page(title: string, lines: Line[], at: number): Page {
  return {
    id: uid(),
    title,
    blocks: lines.map((l) => (typeof l === "string" ? { id: uid(), text: l } : { id: uid(), text: l[0], indent: l[1] })),
    createdAt: at,
    updatedAt: at,
  };
}

export function seedSnapshot(): Snapshot {
  const now = Date.now();
  return {
    version: 1,
    settings: DEFAULT_SETTINGS,
    cards: {},
    pages: [
      page(
        "Real Analysis",
        [
          "# Limits",
          String.raw`$\lim_{x\to a} f(x) = L$ ⇔ $\forall \varepsilon>0\ \exists \delta>0:\ 0<|x-a|<\delta \implies |f(x)-L|<\varepsilon$ ⇔ for every sequence $x_n \to a$ with $x_n \neq a$, $f(x_n)\to L$`,
          String.raw`$(a_n)$ is Cauchy ⇔ $\forall \varepsilon>0\ \exists N:\ m,n\geq N \implies |a_m-a_n|<\varepsilon$`,
          String.raw`$(a_n)$ Cauchy in $\mathbb{R}$ ⇒ $(a_n)$ bounded ⇒ $(a_n)$ has a convergent subsequence ⇒ $(a_n)$ converges`,
          "# Differentiation",
          "## Mean value theorems",
          String.raw`Mean Value Theorem ⇔ $f$ continuous on $[a,b]$, differentiable on $(a,b)$ $\implies \exists\, c\in(a,b):\ f'(c)=\frac{f(b)-f(a)}{b-a}$`,
          [String.raw`⇒ $f'=0$ on $(a,b)$ $\implies$ $f$ is constant on $[a,b]$`, 1],
          [String.raw`⇒ $f' > 0$ on $(a,b)$ $\implies$ $f$ is strictly increasing`, 1],
          String.raw`Rolle's Theorem ⇔ $f$ continuous on $[a,b]$, differentiable on $(a,b)$, $f(a)=f(b)$ $\implies \exists\, c\in(a,b):\ f'(c)=0$`,
          "## Fundamental theorem",
          String.raw`FTC (part 2) ⇔ $$\int_a^b f'(x)\,dx = f(b) - f(a)$$`,
          "## Consequences",
          String.raw`$f$ differentiable at $a$ ⇒ $f$ continuous at $a$`,
          String.raw`$f'(x)=0$ for all $x\in(a,b)$ ⇒ $f$ is constant on $(a,b)$`,
          "# Cardinality",
          "When do two sets have the same cardinality? ⇒ There is a bijection between them",
          String.raw`$A$ is countable ⇔ there is an injection $A \to \mathbb{N}$`,
          String.raw`Cantor's theorem ⇔ $|A| < |\mathcal{P}(A)|$ for every set $A$`,
        ],
        now - 2,
      ),
      page(
        "Microeconomics",
        [
          "# Consumer theory",
          "## Preferences",
          "$\\succsim$ is rational ⇔ $\\succsim$ is complete and transitive",
          "$\\succsim$ rational and continuous ⇒ $\\succsim$ is represented by a continuous utility function",
          "## Demand",
          "Walras' law ⇔ $p\\cdot x(p,w) = w$ for all $p \\gg 0,\\ w>0$",
          "Roy's identity ⇔ $x_\\ell(p,w) = -\\frac{\\partial v(p,w)/\\partial p_\\ell}{\\partial v(p,w)/\\partial w}$",
          "Shephard's lemma ⇔ $h_\\ell(p,u) = \\frac{\\partial e(p,u)}{\\partial p_\\ell}$",
          "## Existence",
          "Let $u$ be continuous and $p \\gg 0$, $w > 0$.",
          ["$B_{p,w}$ is compact ⇒ a utility maximizer exists", 1],
          ["$\\succsim$ strictly convex ⇒ the maximizer is unique", 1],
        ],
        now - 1,
      ),
    ],
  };
}
