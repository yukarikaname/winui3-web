/*
 * The easing math the EasingFunction page demos, ported from the framework's own
 * interpolators. Each EaseInCore is the EaseIn curve verbatim from
 * EasingFunctions.cpp; EaseOut mirrors it and EaseInOut halves both halves
 * (CEasingFunctionImpl::Ease, EasingFunctions.cpp:57-86). The constructor defaults the
 * page's parameterless `new XxxEase()` calls resolve to live in EasingFunctions.h:
 * Amplitude 1 (:122), Exponent 2 (:149), Power 2 (:176), Oscillations 3 and Springiness 3
 * (:308-309), Bounces 3 and Bounciness 2 (:336-337) -- matching Microsoft's API reference.
 */

export type EasingMode = "easeIn" | "easeOut" | "easeInOut";

const PI = Math.PI;
const E = Math.E;
/* FLOAT_EPSILON guards the zero checks in the source; any small epsilon behaves the same
   for the defaults the page uses. */
const EPSILON = 1e-5;

const cores: Record<string, (t: number) => number> = {
  /* CBackInterpolator::EaseInCore (:114-122): t' = max(t, 0); t'^3 - t' * amplitude * sin(t' * PI). */
  BackEase: (t) => {
    const x = t < 0 ? 0 : t;
    return x * x * x - x * 1 * Math.sin(x * PI);
  },
  /* CBounceInterpolator::EaseInCore (:288-322): a geometric series of bounces; bounciness
     clamps to 1.01 so the logs stay finite (GetClampedBounciness, :276-286). */
  BounceEase: (t) => {
    const bounces = 3;
    const bounciness = 2;
    const pow = Math.pow(bounciness, bounces);
    const oneMinusBounciness = 1 - bounciness;
    const sumOfUnits = (1 - pow) / oneMinusBounciness + pow / 2;
    const unitAtT = t * sumOfUnits;
    const bounceAtT = Math.log(-unitAtT * (1 - bounciness) + 1) / Math.log(bounciness);
    const start = Math.floor(bounceAtT);
    const end = start + 1;
    const startTime = (1 - Math.pow(bounciness, start)) / (oneMinusBounciness * sumOfUnits);
    const endTime = (1 - Math.pow(bounciness, end)) / (oneMinusBounciness * sumOfUnits);
    const midTime = (startTime + endTime) / 2;
    const timeRelativeToPeak = t - midTime;
    const radius = midTime - startTime;
    const amplitude = Math.pow(1 / bounciness, bounces - start);
    return (
      (-amplitude / (radius * radius)) *
      (timeRelativeToPeak - radius) *
      (timeRelativeToPeak + radius)
    );
  },
  /* CCircInterpolator::EaseInCore (:88-101): clamp to [-1, 1]; -(sqrt(1 - t^2) - 1). */
  CircleEase: (t) => {
    const x = t < -1 ? -1 : t > 1 ? 1 : t;
    return -1 * (Math.sqrt(1 - x * x) - 1);
  },
  /* CCubicInterpolator::EaseInCore (:194-197): t^3. */
  CubicEase: (t) => t * t * t,
  /* CElasticInterpolator::EaseInCore (:242-258): the exponential modifier times the sine
     crest; oscillations clamp to zero from below (GetClampedOscillations, EasingFunctions.h:303-306). */
  ElasticEase: (t) => {
    const oscillations = 3;
    const springiness = 3;
    const modifier =
      springiness >= -EPSILON && springiness <= EPSILON
        ? t
        : (Math.pow(E, springiness * t) - 1) / (Math.pow(E, springiness) - 1);
    return modifier * Math.sin(t * (2 * PI * oscillations + PI / 2));
  },
  /* CExponentialInterpolator::EaseInCore (:139-147): linear at a zero exponent, otherwise
     the exponential curve normalized to end at 1. */
  ExponentialEase: (t) => {
    const exponent = 2;
    if (exponent >= -EPSILON && exponent <= EPSILON) return t;
    return (Math.pow(E, exponent * t) - 1) / (Math.pow(E, exponent) - 1);
  },
  /* CPowerInterpolator::EaseInCore (:160-165): t^max(power, 0). */
  PowerEase: (t) => Math.pow(t, Math.max(2, 0)),
  /* CQuadraticInterpolator::EaseInCore (:178-181): t^2. */
  QuadraticEase: (t) => t * t,
  /* CQuarticInterpolator::EaseInCore (:210-213): t^4. */
  QuarticEase: (t) => t * t * t * t,
  /* CQuinticInterpolator::EaseInCore (:226-229): t^5. */
  QuinticEase: (t) => t * t * t * t * t,
  /* CSineInterpolator::EaseInCore (:339-342): 1 - sin((1 - t) * PI/2). */
  SineEase: (t) => 1 - Math.sin((1 - t) * (PI / 2)),
};

/**
 * The eased progress at normalized time t -- CEasingFunctionImpl::Ease: EaseIn is the core,
 * EaseOut mirrors it, EaseInOut halves both halves around the midpoint (:57-86).
 */
export function ease(name: string, mode: EasingMode, t: number): number {
  const core = cores[name];
  if (!core) return t;
  if (mode === "easeIn") return core(t);
  if (mode === "easeOut") return 1 - core(1 - t);
  if (t < 0.5) return core(t * 2) / 2;
  return (1 - core(2 - t * 2)) / 2 + 0.5;
}
