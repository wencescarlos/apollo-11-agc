import { LvdcEquations, K } from './lvdc-equations.js';
/*
 * El LVDC, el ordenador de IBM que gobernaba el Saturn V. Las ecuaciones están en lvdc-equations.js;
 * aquí van las partes con saltos: el procesador de sucesos y el del selector de órdenes (switch selector).
 */
const { MSKSSWV, MSKSSS4C0, MSKSSSPEC, MSKSSTB6C, MSKSST6C, MSKSSCLS1, MSKSSCL1, MSKSSTB6A, MSKSSS4C1, MSKSSTB6B, MSKSSCLS3, MSKSSACQU, MSKSSTB6D, MSKSSLI, MSKSSCL3, MSKSSGNSS, MSKSSSBLO, MSKSSSBHI, MSKSSSBOM, MSKSSECSV, MSKSSECS1, MSKSSTB5A, MSKSST3A } = K;
const EPTTB = [0, 5, 13, 18, 38, 55, 71, 93, 107, 110], END = 10000000;
const zero = () => [0, 0, 0];
export class LVDC extends LvdcEquations {
  /** v: interfaz con el vehículo (LVDA). image: datos cargados de AS-506. */
  constructor(v, image) {
    super(); Object.assign(this, { TABLE15: [0, 1].map(() => ({ target: Array.from({ length: 15 }, () => ({})) })) });
    for (const k of ['EPTABLE', 'EPTTIM', 'NISTAT', 'T2STAT', 'DLTTL', 'MF', 'MFK', 'S4MFK', 'MFSArr', 'SSTTBPTR', 'VTIM', 'VENTA', 'Rho', 'Drag_Area', 'C_A', 'DVCA', 'fx', 'gx', 'fxt', 'gxt']) this[k] = new Array(k === 'EPTABLE' || k === 'EPTTIM' ? 131 : 21).fill(0);
    for (const k of ['Fx', 'hx']) this[k] = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
    for (const k of ['DVIH', 'DPM', 'ModeCode24', 'ModeCode25', 'ModeCode26', 'ModeCode27', 'InterruptState', 'OGStatusWord']) this[k] = new Array(32).fill(false);
    for (const k of ['DeltaAtt', 'AttitudeError', 'AttitudeErrorOld', 'W_ES', 'DVAC', 'VOAC', 'DChi_apo', 'R_OG', 'ddotS', 'CurrentAttitude', 'DVDA', 'DVDB']) this[k] = zero();
    this.Init(); Object.defineProperty(this, 'v', { value: v, enumerable: false, writable: true });
    for (const k of ['ModeCode24', 'ModeCode25', 'ModeCode26', 'ModeCode27', 'OGStatusWord']) { const a = this[k]; this[k] = Array.from({ length: 32 }, (_, i) => !!a[i]); }
    if (image) this.loadImage(image);
  }
  loadImage(im) {
    for (const [k, x] of Object.entries(im.state)) this[k] = JSON.parse(JSON.stringify(x));
    for (const [k, x] of Object.entries(im.patch || {})) for (const i in x) this[k][i] = x[i];
    for (const k of ['NISTAT', 'T2STAT']) this[k] = this[k].map(Boolean);
    for (const k of ['alpha_D_op', 'BOOST', 'CHIBARSTEER', 'DFSMC', 'DFTUP', 'Direct_Ascent', 'directstagereset', 'first_op', 'FCLS4', 'FSSAC', 'FTADV', 'FixedAttitudeBurn', 'GATE', 'GATE0', 'GATE1', 'GATE2', 'GATE5', 'HSL', 'init', 'i_op', 'MRS', 'poweredflight', 'ReadyToLaunch', 'ROT', 'ROTR', 'S2_BURNOUT', 'S2_IGNITION', 'S4B_IGN', 'S4B_REIGN', 'SIICenterEngineCutoff', 'SIIOrbitInsertion', 'TerminalConditions', 'theta_N_op', 'TU', 'TU10', 'Timer1Overflow', 'Timer2Overflow', 'ImpactBurnEnabled', 'ImpactBurnInProgress']) this[k] = !!this[k];
    this.SSTABLE = im.fsp.map(([time, stage, channel]) => ({ time, stage, channel })); const P = im.ptr, g = (k) => P[k] ?? 0;
    this.SSTTBPTR = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => g('SSTTB' + i)).concat(g('SSTTB4A'));
    for (const k of ['TB3A', 'S4C1', 'TB6A', 'TB6B', 'TB6C', 'TB6D', 'GSS', 'SIVA', 'SIVB', 'ECS1', 'ECSV', 'SBHI', 'SBLO', 'SBOM', 'TB5A', 'TB5B', 'GAIN', 'ALU', 'TB7A']) this['KSSINDX' + k] = g('SST' + k);
    this.Initialized = true;
  }
  save() { const o = {}; for (const [k, x] of Object.entries(this)) if (k !== 'SSTABLE' && typeof x !== 'function') o[k] = x; return JSON.parse(JSON.stringify(o)); }
  load(o, fsp) { Object.assign(this, JSON.parse(JSON.stringify(o))); this.SSTABLE = fsp.map(([time, stage, channel]) => ({ time, stage, channel })); }
  get timebase() { return this.LVDC_Timebase === 40 ? '4A' : String(this.LVDC_Timebase); }
  /** Las próximas órdenes de la secuencia, con lo que falta para cada una. */
  upcoming(n = 6) {
    const o = []; let i = this.SST1PTR; const t = this.LVDC_TB_ETime + (this.TMM - (this.TAS || 0) > 0 ? 0 : 0);
    while (o.length < n && this.SSTABLE[i] && this.SSTABLE[i].time >= 0 && this.SSTABLE[i].time < END) { const e = this.SSTABLE[i++]; o.push({ ...e, dt: e.time + this.VATRR - (this.DVTRR ?? t) }); }
    return o;
  }

  // ---- Procesador de sucesos -------------------------------------------------------------------
  EventsProcessor(entry) {
    const later = () => { if (this.DFIL1 === false) this.Timer2Interrupt(true); };
    if (entry) {
      if (entry === 1) this.EPTINDX = EPTTB[this.LVDC_Timebase === 40 ? 9 : this.LVDC_Timebase] - 1;
      this.EPTINDX++;
      if (!this.EPTABLE[this.EPTINDX]) { this.T2STAT[2] = false; later(); return; }
      this.VTOLD = this.EPTTIM[this.EPTINDX]; this.DLTTL[2] = this.TI + this.VTOLD; this.T2STAT[2] = true; later(); return;
    }
    for (;;) {
      if (this.DFTBCEP) { this.DFTBCEP = false; return; }
      this.EventAction();
      if (this.DFTBCEP) { this.DFTBCEP = false; return; }
      this.EPTINDX++;
      if (!this.EPTABLE[this.EPTINDX]) { this.T2STAT[2] = false; later(); return; }
      if (this.EPTTIM[this.EPTINDX] === this.VTOLD) continue;
      this.VTOLD = this.EPTTIM[this.EPTINDX]; this.DLTTL[2] = this.TMR + this.VTOLD; return;
    }
  }

  // ---- Selector de órdenes ---------------------------------------------------------------------
  /** Tiempo dentro de la base actual. */
  now() { this.TEMP = this.RealTimeClock; return (this.DVTRB = this.DVTGB + this.DVTRR + (this.TEMP - this.DVRTC)); }
  schedule(mode) { this.SSM = mode + 3; if (this.DFIL3 === false) this.Timer1Interrupt(true); }
  SwitchSelectorProcessor(entry) {
    let pc = ['', 'S05', 'S10', 'S20', 'S30', 'S40', 'S50', 'S55', 'S60', 'S70'][entry] || 'begin';
    const D = (m) => this.DVASW & m, off = (m) => { this.DVASW &= ~m; };
    for (;;) switch (pc) {
      case 'begin':
        this.FASE = false;
        if (D(MSKSSS4C0)) { this.DVASW &= MSKSSWV; if (this.VASPI & MSKSSS4C0) { pc = 'end'; break; } this.VASPI = MSKSSS4C0; this.SST1PTR = this.KSSINDXSIVB; pc = 'SS1050'; break; }
        if (D(MSKSSSPEC)) { this.DVASW &= MSKSSWV; this.VASPI = MSKSSSPEC; this.SST1PTR = this.KSSINDXSIVA; pc = 'SS1050'; break; }
        if (D(MSKSSTB6C)) { off(MSKSSTB6C); this.VASPI |= MSKSST6C; this.ModeCode26[K.MC26_StartTB6C] = true; this.SST1PTR = this.KSSINDXTB6C; this.VATRR = this.now(); pc = 'SS1050'; break; }
        if (D(MSKSSCLS1)) {
          this.VSC10 = this.SST1PTR; this.VSC11 = this.VASPI; this.VSC12 = this.VATRR; this.VASPI = MSKSSCL1; this.VATRR = this.now(); this.FTADV = true;
          if (D(MSKSSTB6A)) { off(MSKSSTB6A); this.ModeCode26[K.MC26_TB6a_Started] = true; this.SST1PTR = this.KSSINDXTB6A; }
          else if (D(MSKSSS4C1)) { off(MSKSSS4C1); this.SST1PTR = this.KSSINDXS4C1; }
          else { off(MSKSSTB6B); this.ModeCode26[K.MC26_TB6b_Started] = true; this.SST1PTR = this.KSSINDXTB6B; }
          pc = 'SS1050'; break;
        }
        pc = this.FSSAC ? 'end' : 'SS0000'; break;
      case 'S05': this.FSSAC = false; pc = 'SS0000'; break;
      case 'SS0000':
        if (this.SSTABLE[this.SST1PTR].time < END) {
          this.VSTGO = this.VSSRT - this.now();
          if (this.VSTGO < 0.5) { pc = 'S30'; break; }
          if (this.DFTUP) { this.DVTGB += this.VGBIA; this.VGBIA = 0; this.DFTUP = false; break; }
          if (this.DVASW !== 0) { pc = 'SS0170'; break; }
          this.VSSTM = this.VSTGO + this.DVTRB - this.DVTGB - this.KCSSK; this.DVSST = this.VSSTM + this.TMR; this.schedule(4); pc = 'end'; break;
        }
        if (this.DVASW !== 0) { pc = 'SS0170'; break; }
        this.DVSST = this.TMM + 500 + (this.RealTimeClock - this.DVRTC); this.schedule(1); pc = 'end'; break;
      case 'SS0170':
        if (!D(MSKSSCLS3)) {
          if (D(MSKSSACQU)) { off(MSKSSACQU); this.SST2PTR = this.KSSINDXGAIN; this.VATR4 = this.now(); }
          else if (D(MSKSSTB6D)) { off(MSKSSTB6D); this.SST2PTR = this.KSSINDXTB6D; this.VATR4 = this.now(); }
          else { off(MSKSSLI); this.SST2PTR = this.KSSINDXALU; this.VATR4 = 0; }
          this.FCLS4 = true; this.FTADV = false; this.SSSelectionAndSetupRoutine(); pc = 'SS0000'; break;
        }
        if (this.VASPI !== 0) { pc = 'end'; break; }
        this.VSC30 = this.SST1PTR; this.VSC31 = this.VASPI; this.VSC32 = this.VATRR; this.VASPI = MSKSSCL3; this.VATRR = this.now(); this.FTADV = true;
        if (D(MSKSSGNSS)) { off(MSKSSGNSS); this.SST1PTR = this.KSSINDXGSS; } else if (D(MSKSSSBLO)) { off(MSKSSSBLO); this.SST1PTR = this.KSSINDXSBLO; } else if (D(MSKSSSBHI)) { off(MSKSSSBHI); this.SST1PTR = this.KSSINDXSBHI; }
        else if (D(MSKSSSBOM)) { off(MSKSSSBOM); this.SST1PTR = this.KSSINDXSBLO; } else if (D(MSKSSECSV)) this.SST1PTR = this.KSSINDXECSV; else if (D(MSKSSECS1)) this.SST1PTR = this.KSSINDXECS1;
        else if (D(MSKSSTB5A)) { off(MSKSSTB5A); this.SST1PTR = this.KSSINDXTB7A; } else { this.SST1PTR = this.KSSINDXTB3A; off(MSKSST3A); }
        this.SSSelectionAndSetupRoutine(); pc = 'SS0000'; break;
      case 'end': this.FASE = true; return;
      case 'S10': // cambio de base de tiempo
        this.VASPI = 0; this.VATRR = 0; this.FCLS4 = false; this.DVASW &= MSKSSWV; this.FTADV = true; this.SST1PTR = this.SSTTBPTR[this.LVDC_Timebase === 40 ? 8 : this.LVDC_Timebase - 1]; pc = 'SS1050'; break;
      case 'SS1050': this.SSSelectionAndSetupRoutine(); if (this.FSSAC) { pc = 'S20'; break; } this.VSSW = this.KSSB1; pc = 'SS0000'; break;
      case 'S20': this.SSM = 4; this.SSTUPQ(this.KSSB8); this.VSSW = this.KSSB5; pc = 'end'; break;
      case 'S30': this.FSSAC = true; if (this.VSNA1 === 0 && this.VSNA2 === 0) { this.FSSAC = false; this.AdvanceToNextSSRoutine(); pc = 'SS0000'; break; } pc = 'S40'; break;
      case 'S40': this.SSM = 9; this.SSTUPQ(this.VSSW); pc = 'end'; break;
      case 'S50': case 'S55':
        if (this.VASPI & MSKSSS4C0) { this.DVSST = 1e10; return; }
        if (this.VSSRT === 0) { pc = 'S60'; break; }
        if (this.VSSRT - this.now() <= 0) { pc = 'S60'; break; }
        this.VSSTM = this.VSSRT - this.DVTGB; this.DVSST = this.VSSTM + this.TMR; this.schedule(8); return;
      case 'S60': this.v.SwitchSelector(this.VSNA1, this.VSNA2); this.SSM = 12; this.SSTUPQ(this.KSSB2); if (this.VASPI & MSKSSS4C0) this.VASPI = 0; return;
      case 'S70':
        this.SSM = 4; this.SSTUPQ(this.KSSB3); this.AdvanceToNextSSRoutine(); this.VSSW = this.KSSB1;
        if (this.VSNA1 === 0 && this.VSNA2 === 107) off(MSKSSECS1); else if (this.VSNA1 === 0 && this.VSNA2 === 108) off(MSKSSECSV); else if (this.VSNA1 === 0 && this.VSNA2 === 68) this.DPM[K.DIN9_SCControlOfSaturn] = false; return;
      default: throw new Error('Selector: ' + pc);
    }
  }
  SSSelectionAndSetupRoutine() {
    const T = this.SSTABLE; let second = false;
    if (!this.FTADV) { if (T[this.SST2PTR].time >= 0) second = true; else { this.FCLS4 = false; this.FTADV = true; } }
    else {
      for (let n = 0; n < 8 && T[this.SST1PTR].time < 0; n++) {
        if (this.VASPI & MSKSSSPEC) { this.VASPI = MSKSSS4C0; this.DVASW &= MSKSSWV; this.SST1PTR = this.KSSINDXSIVB; }
        else if (this.VASPI & MSKSSCL3) { this.SST1PTR = this.VSC30; this.VASPI = this.VSC31; this.VATRR = this.VSC32; }
        else if (this.VASPI & MSKSSCL1) { this.SST1PTR = this.VSC10; this.VASPI = this.VSC11; this.VATRR = this.VSC12; }
        else { this.VASPI = 0; this.VATRR = 0; this.SST1PTR = this.first_op ? this.KSSINDXTB5A : this.KSSINDXTB5B; this.StartTimebase5(); /* tras cancelar la inyección (TB6C) hay que volver a cerrar la vigilancia del motor */ this.S4B_REIGN = false; this.DVIH[K.INT4_SIVBEngineOutB] = this.DPM[K.DIN5_SIVBEngineOutA] = true; }
      }
      second = this.FCLS4;
    }
    if (second && T[this.SST1PTR].time + this.VATRR - 0.5 >= T[this.SST2PTR].time + this.VATR4) { this.FTADV = false; this.VSSRT = T[this.SST2PTR].time + this.VATR4; this.VSNA1 = T[this.SST2PTR].stage; this.VSNA2 = T[this.SST2PTR].channel; }
    else { this.FTADV = true; this.VSSRT = T[this.SST1PTR].time + this.VATRR; this.VSNA1 = T[this.SST1PTR].stage; this.VSNA2 = T[this.SST1PTR].channel; }
  }
}
export { K };
