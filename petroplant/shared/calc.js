// Process Atlas: engineering core shared by the browser and the server.
// Every figure the visitor sees (thickness, weight, power, price) comes from
// these functions, and the server re-runs them on submit, so a quote can never
// carry a price the client invented.

export const MATERIALS = {
  CS:     { ar: 'فولاذ كربوني SA-516-70', en: 'Carbon steel SA-516-70', S: 138, rho: 7850, rate: 4.2 },
  SS304:  { ar: 'فولاذ مقاوم 304',          en: 'Stainless 304',          S: 138, rho: 7900, rate: 10.5 },
  SS316L: { ar: 'فولاذ مقاوم 316L',         en: 'Stainless 316L',         S: 115, rho: 8000, rate: 13.5 },
  DUPLEX: { ar: 'دوبلكس 2205',              en: 'Duplex 2205',            S: 172, rho: 7800, rate: 19 },
  INC625: { ar: 'إنكونيل 625',              en: 'Inconel 625',            S: 207, rho: 8440, rate: 58 }
};

export const DEFAULT_PRICING = {
  currency: 'USD',
  margin: 0.18,          // markup over fabricated cost
  marketFactor: 1.0,     // global index the owner moves with steel prices
  rates: Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [k, m.rate]))
};

const g = 9.81;
const R = 8.314;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const plate = (mm) => Math.max(6, Math.ceil(mm / 2) * 2);       // round up to 2 mm plate steps, 6 mm minimum
const MOTORS = [0.75, 1.1, 1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55, 75, 90, 110, 132, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000];
const motor = (kw) => MOTORS.find((m) => m >= kw * 1.1) ?? Math.ceil(kw * 1.1 / 500) * 500;

// ASME VIII Div. 1, UG-27 (cylindrical shell, circumferential stress) and UG-32 (2:1 ellipsoidal head)
export function shellThickness(P_barg, D_m, matKey, E = 0.85, CA = 3) {
  const P = Math.max(P_barg, 1) * 0.1;          // MPa
  const S = MATERIALS[matKey].S;
  const Rmm = (D_m * 1000) / 2;
  return plate((P * Rmm) / (S * E - 0.6 * P) + CA);
}
export function headThickness(P_barg, D_m, matKey, E = 0.85, CA = 3) {
  const P = Math.max(P_barg, 1) * 0.1;
  const S = MATERIALS[matKey].S;
  return plate((P * D_m * 1000) / (2 * S * E - 0.2 * P) + CA);
}
const shellMass = (D, L, tmm, rho) => Math.PI * D * L * (tmm / 1000) * rho;
const headMass = (D, tmm, rho) => 1.084 * D * D * (tmm / 1000) * rho;   // blank area of a 2:1 ellipsoidal head

// ------------------------------------------------------------------ catalogue
// Each unit: tag, names, the parameters a customer may change (with limits,
// so the server can reject anything out of range), and compute(spec).

const P = (key, ar, en, unit, min, max, step, def) => ({ key, ar, en, unit, min, max, step, def, kind: 'num' });
const C = (key, ar, en, options, def) => ({ key, ar, en, options, def, kind: 'choice' });
const matChoice = (def = 'CS') => C('material', 'مادة الإنشاء', 'Material of construction',
  Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [k, { ar: m.ar, en: m.en }])), def);

export const CATALOGUE = {
  column: {
    tag: 'C-101', ar: 'برج التقطير التجزيئي', en: 'Fractionation column',
    blurb: {
      ar: 'يفصل الخام المسخَّن إلى قطفات حسب درجة الغليان: الغاز في القمة، والديزل والمخلّفات في الأسفل. كل صينية مرحلة توازن بين البخار الصاعد والسائل النازل.',
      en: 'Splits heated feed into cuts by boiling point: gas leaves the top, diesel and residue the bottom. Every tray is one equilibrium stage between rising vapour and falling liquid.'
    },
    params: [
      P('diameter', 'القطر الداخلي', 'Inside diameter', 'm', 1, 6, 0.1, 3.2),
      P('height', 'الارتفاع (مماس–مماس)', 'Height (tan–tan)', 'm', 10, 60, 0.5, 36),
      P('trays', 'عدد الصواني', 'Number of trays', '', 10, 80, 1, 42),
      P('pressure', 'ضغط التصميم', 'Design pressure', 'barg', 1, 40, 0.5, 3.5),
      C('trayType', 'نوع الصواني', 'Tray type', {
        sieve: { ar: 'غربالية', en: 'Sieve' }, valve: { ar: 'صمامية', en: 'Valve' }, bubble: { ar: 'فقاعية الغطاء', en: 'Bubble cap' }
      }, 'valve'),
      matChoice('CS')
    ],
    compute(s, pr) {
      const t = shellThickness(s.pressure, s.diameter, s.material);
      const th = headThickness(s.pressure, s.diameter, s.material);
      const rho = MATERIALS[s.material].rho;
      const shell = shellMass(s.diameter, s.height, t, rho) + 2 * headMass(s.diameter, th, rho);
      const trayArea = Math.PI / 4 * s.diameter ** 2;
      const trayKg = s.trays * trayArea * 0.004 * rho * 1.7;     // deck + downcomers + supports
      const skirt = shellMass(s.diameter, 3, Math.max(10, t), 7850);
      const mass = shell + trayKg + skirt;
      const typeF = { sieve: 1, valve: 1.35, bubble: 2.1 }[s.trayType];
      const spacing = (s.height - 4) / s.trays;
      const warnings = [];
      if (spacing < 0.45) warnings.push({ ar: `تباعد الصواني ${spacing.toFixed(2)} م أقل من 0.45 م: زِد الارتفاع أو قلّل الصواني.`, en: `Tray spacing ${spacing.toFixed(2)} m is under 0.45 m: raise the height or cut trays.` });
      if (s.height / s.diameter > 30) warnings.push({ ar: 'نسبة الارتفاع إلى القطر تتجاوز 30: يلزم تحليل حمل الرياح.', en: 'Height/diameter above 30: a wind-load check is needed.' });
      const cost = price(pr, s.material, shell + trayKg * typeF, skirt);
      return {
        rows: [
          ['shellT', 'سماكة الجسم (ASME VIII)', 'Shell thickness (ASME VIII)', t, 'mm'],
          ['headT', 'سماكة الرأس 2:1', '2:1 head thickness', th, 'mm'],
          ['spacing', 'تباعد الصواني', 'Tray spacing', +spacing.toFixed(2), 'm'],
          ['volume', 'الحجم الداخلي', 'Internal volume', +(trayArea * s.height).toFixed(1), 'm³'],
          ['mass', 'الوزن الفارغ', 'Empty weight', +(mass / 1000).toFixed(1), 't']
        ], warnings, mass, cost, lead: leadWeeks(mass, s.material)
      };
    }
  },

  exchanger: {
    tag: 'E-101', ar: 'مبادل حراري أنبوبي', en: 'Shell-and-tube exchanger',
    blurb: {
      ar: 'سائل يمرّ داخل حزمة الأنابيب وآخر حولها داخل الغلاف، فتنتقل الحرارة عبر جدار الأنبوب. الحواجز تجبر سائل الغلاف على عبور الحزمة مرّات عدّة.',
      en: 'One fluid runs inside the tube bundle, the other around it in the shell; heat crosses the tube wall. Baffles force the shell fluid across the bundle again and again.'
    },
    params: [
      P('shellD', 'قطر الغلاف', 'Shell diameter', 'm', 0.3, 2, 0.05, 1.0),
      P('length', 'طول الأنابيب', 'Tube length', 'm', 2, 9, 0.5, 6),
      C('tubeOD', 'القطر الخارجي للأنبوب', 'Tube OD', { '19.05': { ar: '¾ بوصة (19.05 مم)', en: '¾ in (19.05 mm)' }, '25.4': { ar: '1 بوصة (25.4 مم)', en: '1 in (25.4 mm)' } }, '19.05'),
      P('pressure', 'ضغط تصميم الغلاف', 'Shell design pressure', 'barg', 1, 60, 0.5, 12),
      C('tema', 'نوع TEMA', 'TEMA type', { AES: { ar: 'AES: رأس عائم', en: 'AES: floating head' }, BEM: { ar: 'BEM: ألواح ثابتة', en: 'BEM: fixed tubesheet' }, AEU: { ar: 'AEU: أنابيب على شكل U', en: 'AEU: U-tube' } }, 'AES'),
      matChoice('CS')
    ],
    compute(s, pr) {
      const d = +s.tubeOD / 1000, pt = 1.25 * d;
      const Dotl = s.shellD - 0.035;
      const Nt = Math.floor(0.785 * (0.9 / 0.87) * Dotl ** 2 / (pt ** 2));   // Kern / Serth tube-count estimate, triangular pitch
      const area = Nt * Math.PI * d * s.length;
      const rho = MATERIALS[s.material].rho;
      const t = shellThickness(s.pressure, s.shellD, s.material);
      const tubes = Nt * Math.PI * d * s.length * 0.00211 * rho;               // BWG 14 wall
      const sheets = 2 * Math.PI / 4 * s.shellD ** 2 * Math.max(0.04, s.shellD * 0.08) * rho * 0.6;
      const shell = shellMass(s.shellD, s.length, t, rho) + 2 * headMass(s.shellD, t, rho) * 1.4;
      const mass = tubes + sheets + shell;
      const temaF = { AES: 1.25, BEM: 1, AEU: 1.08 }[s.tema];
      const warnings = [];
      if (s.length / s.shellD > 12) warnings.push({ ar: 'نسبة الطول إلى القطر أعلى من 12: راجع اهتزاز الأنابيب ودعم الحزمة.', en: 'L/D above 12: check tube vibration and bundle support.' });
      if (s.tema === 'BEM' && s.length > 7) warnings.push({ ar: 'الألواح الثابتة مع أنابيب طويلة تحتاج وصلة تمدّد في الغلاف.', en: 'A fixed tubesheet with long tubes needs a shell expansion joint.' });
      return {
        rows: [
          ['tubes', 'عدد الأنابيب', 'Tube count', Nt, ''],
          ['area', 'مساحة انتقال الحرارة', 'Heat-transfer area', +area.toFixed(1), 'm²'],
          ['shellT', 'سماكة الغلاف', 'Shell thickness', t, 'mm'],
          ['pitch', 'خطوة الأنابيب (مثلثية)', 'Tube pitch (triangular)', +(pt * 1000).toFixed(1), 'mm'],
          ['mass', 'الوزن الفارغ', 'Empty weight', +(mass / 1000).toFixed(2), 't']
        ], warnings, mass, cost: price(pr, s.material, mass * temaF, 0, 1.6), lead: leadWeeks(mass, s.material) + 4
      };
    }
  },

  pump: {
    tag: 'P-101', ar: 'مضخة طاردة مركزية', en: 'Centrifugal pump',
    blurb: {
      ar: 'الدفّاعة الدوّارة تقذف السائل نحو الخارج فتحوّل طاقة الحركة إلى ضغط داخل الحلزون. السرعة المحيطية للدفّاعة هي ما يحدّد الرفع.',
      en: 'The spinning impeller flings liquid outward and the volute turns that speed into pressure. Impeller tip speed is what sets the head.'
    },
    params: [
      P('flow', 'معدل التدفق', 'Flow rate', 'm³/h', 5, 2000, 5, 250),
      P('head', 'الرفع', 'Head', 'm', 10, 300, 5, 90),
      P('sg', 'الكثافة النوعية', 'Specific gravity', '', 0.5, 1.5, 0.01, 0.85),
      C('speed', 'سرعة الدوران', 'Speed', { '1480': { ar: '1480 د/د (4 أقطاب)', en: '1480 rpm (4-pole)' }, '2970': { ar: '2970 د/د (قطبان)', en: '2970 rpm (2-pole)' } }, '2970'),
      C('seal', 'مانع التسرب', 'Mechanical seal', { single: { ar: 'مفرد (API Plan 11)', en: 'Single (API Plan 11)' }, dual: { ar: 'مزدوج (API Plan 53A)', en: 'Dual (API Plan 53A)' } }, 'single'),
      matChoice('CS')
    ],
    compute(s, pr) {
      const Q = s.flow / 3600, rho = s.sg * 1000, n = +s.speed;
      const hyd = rho * g * Q * s.head / 1000;                                 // kW
      const eta = clamp(0.5 + 0.075 * Math.log(s.flow / 10), 0.42, 0.86);
      const shaft = hyd / eta;
      const m = motor(shaft);
      const u2 = Math.sqrt(g * s.head / 0.55);                                 // head coefficient ψ ≈ 0.55
      const D2 = 60 * u2 / (Math.PI * n);
      const Ns = n * Math.sqrt(Q) / s.head ** 0.75;
      const warnings = [];
      if (D2 > 0.6) warnings.push({ ar: `قطر الدفّاعة ${(D2 * 1000).toFixed(0)} مم كبير: جرّب سرعة أعلى أو مضخة متعددة المراحل.`, en: `Impeller ${(D2 * 1000).toFixed(0)} mm is large: try the higher speed or a multistage pump.` });
      if (Ns < 10) warnings.push({ ar: 'السرعة النوعية منخفضة جدًا: الكفاءة ستكون ضعيفة.', en: 'Specific speed is very low: efficiency will be poor.' });
      const mass = 120 + 9 * m ** 0.85 + 300 * D2;
      const base = 6500 + 2200 * m ** 0.62;
      const matF = pr.rates[s.material] / pr.rates.CS;
      const cost = finish(pr, (base * (0.55 + 0.45 * matF) + (s.seal === 'dual' ? 9500 : 2800)));
      return {
        rows: [
          ['hyd', 'القدرة الهيدروليكية', 'Hydraulic power', +hyd.toFixed(1), 'kW'],
          ['eta', 'الكفاءة المقدّرة', 'Estimated efficiency', +(eta * 100).toFixed(0), '%'],
          ['shaft', 'قدرة العمود', 'Shaft power', +shaft.toFixed(1), 'kW'],
          ['motor', 'المحرّك القياسي (IEC)', 'Standard motor (IEC)', m, 'kW'],
          ['D2', 'قطر الدفّاعة', 'Impeller diameter', +(D2 * 1000).toFixed(0), 'mm'],
          ['Ns', 'السرعة النوعية', 'Specific speed', +Ns.toFixed(1), '']
        ], warnings, mass, cost, lead: 14 + Math.round(m / 60), anim: { rpm: n, D2 }
      };
    }
  },

  compressor: {
    tag: 'K-101', ar: 'ضاغط طارد مركزي متعدد المراحل', en: 'Multistage centrifugal compressor',
    blurb: {
      ar: 'دوّارات متتالية على عمود واحد، كل مرحلة ترفع الضغط بنسبة محدودة. الغلاف مقسوم أفقيًا ليُرفع نصفه العلوي عند الصيانة.',
      en: 'Impellers in series on one shaft, each stage adding a limited pressure ratio. The casing splits horizontally so the top half lifts off for maintenance.'
    },
    params: [
      P('flow', 'التدفق عند السحب', 'Inlet flow', 'm³/h', 500, 60000, 500, 12000),
      P('p1', 'ضغط السحب', 'Suction pressure', 'bara', 1, 40, 0.5, 4),
      P('p2', 'ضغط الطرد', 'Discharge pressure', 'bara', 2, 150, 0.5, 18),
      P('mw', 'الوزن الجزيئي للغاز', 'Gas molecular weight', 'kg/kmol', 2, 60, 0.5, 19),
      P('stages', 'عدد المراحل', 'Number of stages', '', 1, 10, 1, 7),
      matChoice('CS')
    ],
    compute(s, pr) {
      const k = 1.28, Z = 0.97, T1 = 308;
      const ratio = Math.max(s.p2 / s.p1, 1.01);
      const rho1 = s.p1 * 1e5 * s.mw / (Z * R * 1000 * T1);
      const mdot = rho1 * s.flow / 3600;
      const ex = (k - 1) / k, eta = 0.78;
      const Hstage = k / (k - 1) * Z * (R * 1000 / s.mw) * T1 * (Math.pow(ratio, ex / s.stages) - 1) / 1000;   // kJ/kg, with intercooling back to T1
      const power = mdot * Hstage * s.stages / eta;
      const T2 = T1 * (1 + (Math.pow(ratio, ex / s.stages) - 1) / eta) - 273.15;
      const warnings = [];
      if (Hstage > 36) warnings.push({ ar: `الرفع لكل مرحلة ${Hstage.toFixed(0)} كج/كغ يتجاوز ~36: أضف مراحل.`, en: `Head per stage ${Hstage.toFixed(0)} kJ/kg exceeds ~36: add stages.` });
      if (T2 > 175) warnings.push({ ar: `حرارة الطرد ${T2.toFixed(0)}°م مرتفعة: يلزم تبريد بيني.`, en: `Discharge temperature ${T2.toFixed(0)}°C is high: intercooling needed.` });
      if (s.p2 <= s.p1) warnings.push({ ar: 'ضغط الطرد يجب أن يتجاوز ضغط السحب.', en: 'Discharge pressure must exceed suction pressure.' });
      const m = motor(power);
      const mass = 2500 + 18 * power ** 0.8 + 900 * s.stages;
      const matF = pr.rates[s.material] / pr.rates.CS;
      const cost = finish(pr, (180000 + 1450 * power ** 0.82) * (0.7 + 0.3 * matF) * (1 + 0.06 * s.stages));
      return {
        rows: [
          ['ratio', 'نسبة الانضغاط الكلية', 'Overall pressure ratio', +ratio.toFixed(2), ''],
          ['mdot', 'التدفق الكتلي', 'Mass flow', +(mdot * 3.6).toFixed(1), 't/h'],
          ['Hs', 'الرفع لكل مرحلة', 'Head per stage', +Hstage.toFixed(1), 'kJ/kg'],
          ['T2', 'حرارة الطرد لكل مرحلة', 'Discharge temp. per stage', +T2.toFixed(0), '°C'],
          ['power', 'قدرة الغاز', 'Gas power', +power.toFixed(0), 'kW'],
          ['motor', 'المحرّك', 'Driver rating', m, 'kW']
        ], warnings, mass, cost, lead: 38 + s.stages * 2
      };
    }
  },

  reactor: {
    tag: 'R-101', ar: 'مفاعل خلط مستمر بقميص تبريد', en: 'Jacketed stirred-tank reactor',
    blurb: {
      ar: 'وعاء ضغط يُبقي المواد المتفاعلة مخلوطة بانتظام بواسطة المحرّك، والقميص الخارجي يسحب حرارة التفاعل. الحواجز الداخلية تمنع الدوّامة.',
      en: 'A pressure vessel whose agitator keeps the reactants evenly mixed while the outer jacket carries away the heat of reaction. Internal baffles stop the vortex.'
    },
    params: [
      P('volume', 'الحجم الإجمالي', 'Total volume', 'm³', 1, 80, 1, 25),
      P('ld', 'نسبة الطول إلى القطر', 'Length/diameter', '', 1, 3, 0.1, 1.5),
      P('pressure', 'ضغط التصميم', 'Design pressure', 'barg', 1, 60, 0.5, 10),
      P('kwm3', 'شدّة الخلط', 'Mixing intensity', 'kW/m³', 0.2, 4, 0.1, 1.2),
      C('impeller', 'نوع الدفّاعة', 'Impeller type', { pbt: { ar: 'شفرات مائلة', en: 'Pitched blade' }, rushton: { ar: 'توربين رشتون', en: 'Rushton turbine' }, anchor: { ar: 'مرساة', en: 'Anchor' } }, 'pbt'),
      matChoice('SS316L')
    ],
    compute(s, pr) {
      const D = Math.cbrt(4 * s.volume / (Math.PI * s.ld));
      const L = s.ld * D;
      const t = shellThickness(s.pressure, D, s.material);
      const th = headThickness(s.pressure, D, s.material);
      const rho = MATERIALS[s.material].rho;
      const vessel = shellMass(D, L, t, rho) + 2 * headMass(D, th, rho);
      const jacket = shellMass(D + 0.1, L * 0.85, 8, 7850);
      const agit = s.kwm3 * s.volume;
      const m = motor(agit);
      const mass = vessel + jacket + 60 * m ** 0.7;
      const Np = { pbt: 1.3, rushton: 5, anchor: 0.35 }[s.impeller];
      const Di = D * (s.impeller === 'anchor' ? 0.9 : 0.33);
      const N = Math.cbrt(agit * 1000 / (Np * 1000 * Di ** 5)) * 60;            // P = Np ρ N³ D⁵
      const warnings = [];
      if (s.impeller === 'anchor' && s.kwm3 > 1.5) warnings.push({ ar: 'المرساة مناسبة للسوائل اللزجة بشدّة خلط منخفضة.', en: 'Anchors suit viscous duty at low mixing intensity.' });
      const cost = price(pr, s.material, vessel, jacket, 1.45) + finish(pr, 4000 + 1900 * m ** 0.7);
      return {
        rows: [
          ['D', 'القطر الداخلي', 'Inside diameter', +D.toFixed(2), 'm'],
          ['L', 'الطول المستقيم', 'Straight side', +L.toFixed(2), 'm'],
          ['shellT', 'سماكة الجسم', 'Shell thickness', t, 'mm'],
          ['motor', 'محرّك الخلّاط', 'Agitator motor', m, 'kW'],
          ['rpm', 'سرعة الدفّاعة', 'Impeller speed', +N.toFixed(0), 'rpm'],
          ['mass', 'الوزن الفارغ', 'Empty weight', +(mass / 1000).toFixed(1), 't']
        ], warnings, mass, cost, lead: leadWeeks(mass, s.material) + 3, anim: { rpm: N, D, L }
      };
    }
  },

  separator: {
    tag: 'V-101', ar: 'فاصل أفقي ثلاثي الأطوار', en: 'Three-phase horizontal separator',
    blurb: {
      ar: 'يستقبل خليط البئر فيفصله بالجاذبية: الغاز يخرج من الأعلى عبر مزيل الضباب، والزيت يطفو فوق الماء ويعبر السدّ إلى حجرته.',
      en: 'Takes the well stream and lets gravity sort it: gas leaves the top through the mist eliminator, oil floats over the water and spills across the weir.'
    },
    params: [
      P('diameter', 'القطر الداخلي', 'Inside diameter', 'm', 1, 4.5, 0.1, 2.6),
      P('length', 'الطول (مماس–مماس)', 'Length (tan–tan)', 'm', 3, 20, 0.5, 9),
      P('pressure', 'ضغط التصميم', 'Design pressure', 'barg', 1, 100, 1, 18),
      P('liquid', 'تدفق السائل (زيت + ماء)', 'Liquid flow (oil + water)', 'm³/h', 10, 1500, 10, 220),
      matChoice('CS')
    ],
    compute(s, pr) {
      const t = shellThickness(s.pressure, s.diameter, s.material);
      const th = headThickness(s.pressure, s.diameter, s.material);
      const rho = MATERIALS[s.material].rho;
      const shell = shellMass(s.diameter, s.length, t, rho) + 2 * headMass(s.diameter, th, rho);
      const internals = 0.08 * shell;
      const liqVol = Math.PI / 4 * s.diameter ** 2 * s.length * 0.5;
      const retention = liqVol / s.liquid * 60;
      const LD = s.length / s.diameter;
      const warnings = [];
      if (retention < 5) warnings.push({ ar: `زمن البقاء ${retention.toFixed(1)} دقيقة أقل من 5: كبّر الوعاء.`, en: `Retention ${retention.toFixed(1)} min is under 5: enlarge the vessel.` });
      if (LD < 2.5 || LD > 6) warnings.push({ ar: `نسبة L/D = ${LD.toFixed(1)} خارج المدى الاقتصادي 3–5.`, en: `L/D = ${LD.toFixed(1)} is outside the economic 3–5 range.` });
      return {
        rows: [
          ['shellT', 'سماكة الجسم', 'Shell thickness', t, 'mm'],
          ['retention', 'زمن بقاء السائل', 'Liquid retention', +retention.toFixed(1), 'min'],
          ['LD', 'نسبة L/D', 'L/D ratio', +LD.toFixed(2), ''],
          ['volume', 'الحجم الداخلي', 'Internal volume', +(liqVol * 2).toFixed(1), 'm³'],
          ['mass', 'الوزن الفارغ', 'Empty weight', +((shell + internals) / 1000).toFixed(1), 't']
        ], warnings, mass: shell + internals, cost: price(pr, s.material, shell, internals, 1.3), lead: leadWeeks(shell, s.material)
      };
    }
  },

  tank: {
    tag: 'TK-201', ar: 'خزان تخزين بسقف عائم', en: 'Floating-roof storage tank',
    blurb: {
      ar: 'السقف يطفو على سطح المنتج فيرتفع وينخفض معه، فلا يبقى فراغ بخار يتبخّر فيه الوقود. حلقات الجدار تَرِقّ كلما صعدنا لأن الضغط الهيدروستاتيكي يقل.',
      en: 'The roof floats on the product and rides up and down with it, so there is no vapour space to lose fuel to. Shell courses thin out toward the top as hydrostatic pressure falls.'
    },
    params: [
      P('diameter', 'القطر', 'Diameter', 'm', 8, 90, 1, 36),
      P('height', 'ارتفاع الجدار', 'Shell height', 'm', 8, 22, 0.4, 16.8),
      P('sg', 'الكثافة النوعية للمنتج', 'Product specific gravity', '', 0.6, 1.2, 0.01, 0.86),
      C('roof', 'نوع السقف', 'Roof type', { efr: { ar: 'عائم خارجي', en: 'External floating' }, ifr: { ar: 'عائم داخلي بقبة', en: 'Internal floating, dome' }, cone: { ar: 'مخروطي ثابت', en: 'Fixed cone' } }, 'efr'),
      matChoice('CS')
    ],
    compute(s, pr) {
      // API 650 one-foot method (SI): td = 4.9 D (H − 0.3) G / Sd + CA
      const Sd = 160, CA = 1.5, courseH = 2.4;
      const n = Math.ceil(s.height / courseH);
      const courses = [];
      for (let i = 0; i < n; i++) {
        const Hi = s.height - i * courseH;
        const td = 4.9 * s.diameter * (Hi - 0.3) * s.sg / Sd + CA;
        const min = s.diameter < 15 ? 5 : s.diameter < 36 ? 6 : s.diameter < 60 ? 8 : 10;
        courses.push(Math.max(min, Math.ceil(td)));
      }
      const rho = MATERIALS[s.material].rho;
      const shell = courses.reduce((a, t, i) => a + Math.PI * s.diameter * Math.min(courseH, s.height - i * courseH) * t / 1000 * rho, 0);
      const bottom = Math.PI / 4 * s.diameter ** 2 * 0.008 * rho;
      const roof = Math.PI / 4 * s.diameter ** 2 * (s.roof === 'efr' ? 0.011 : s.roof === 'ifr' ? 0.012 : 0.006) * rho;
      const mass = shell + bottom + roof;
      const cap = Math.PI / 4 * s.diameter ** 2 * (s.height - 1);
      const warnings = [];
      if (s.diameter / s.height > 6) warnings.push({ ar: 'خزان عريض جدًا: راجع استقرار السقف العائم.', en: 'Very wide tank: check floating-roof stability.' });
      if (courses[0] > 40) warnings.push({ ar: 'الحلقة السفلية تتجاوز 40 مم: يُفضَّل فولاذ أعلى مقاومة.', en: 'Bottom course over 40 mm: use a higher-strength steel.' });
      return {
        rows: [
          ['cap', 'السعة الصافية', 'Working capacity', Math.round(cap), 'm³'],
          ['bbl', 'بالبراميل', 'In barrels', Math.round(cap * 6.2898), 'bbl'],
          ['t1', 'سماكة الحلقة السفلى (API 650)', 'Bottom course (API 650)', courses[0], 'mm'],
          ['tn', 'سماكة الحلقة العليا', 'Top course', courses[n - 1], 'mm'],
          ['courses', 'عدد الحلقات', 'Shell courses', n, ''],
          ['mass', 'وزن الفولاذ', 'Steel weight', +(mass / 1000).toFixed(0), 't']
        ], warnings, mass, cost: price(pr, s.material, mass, 0, 0.9), lead: 20 + Math.round(mass / 1e5), anim: { courses }
      };
    }
  }
};

function price(pr, mat, kgMain, kgCS = 0, complexity = 1) {
  return finish(pr, (kgMain * pr.rates[mat] + kgCS * pr.rates.CS) * complexity);
}
function finish(pr, cost) {
  const v = cost * pr.marketFactor * (1 + pr.margin);
  const step = v > 1e6 ? 5000 : v > 1e5 ? 1000 : 100;
  return Math.round(v / step) * step;
}
function leadWeeks(kg, mat) {
  return Math.round(12 + kg / 9000 + (mat === 'CS' ? 0 : mat === 'INC625' ? 12 : 5));
}

export function defaults(type) {
  return Object.fromEntries(CATALOGUE[type].params.map((p) => [p.key, p.def]));
}

// Server-side guard: coerce, clamp and reject anything outside the catalogue.
export function sanitize(type, input) {
  const unit = CATALOGUE[type];
  if (!unit) throw new Error('unknown equipment');
  const out = {};
  for (const p of unit.params) {
    const v = input?.[p.key];
    if (p.kind === 'num') {
      const n = Number(v);
      out[p.key] = Number.isFinite(n) ? clamp(n, p.min, p.max) : p.def;
    } else {
      out[p.key] = Object.hasOwn(p.options, String(v)) ? String(v) : p.def;
    }
  }
  return out;
}

export function evaluate(type, spec, pricing = DEFAULT_PRICING) {
  const s = sanitize(type, spec);
  return { spec: s, ...CATALOGUE[type].compute(s, pricing) };
}
