import { uid } from "./id";
import { DEFAULT_SETTINGS, type Page, type Snapshot } from "./types";

function page(title: string, lines: string[], at: number): Page {
  return {
    id: uid(),
    title,
    blocks: lines.map((text) => ({ id: uid(), text })),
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
          String.raw`Rolle's Theorem ⇔ $f$ continuous on $[a,b]$, differentiable on $(a,b)$, $f(a)=f(b)$ $\implies \exists\, c\in(a,b):\ f'(c)=0$`,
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
          "$u$ continuous, $p \\gg 0$ ⇒ $B_{p,w}$ is compact ⇒ a utility maximizer exists",
        ],
        now - 1,
      ),
    ],
  };
}
