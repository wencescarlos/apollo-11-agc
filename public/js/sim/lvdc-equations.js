// Generado por tools/port-lvdc.py a partir de LVDC.cpp de NASSP. No se edita a mano.
// Ecuaciones del programa de vuelo del LVDC del Saturn V, según el Equation Defining Document de IBM.
// LVDC++ (C) Nassp Contributors: Jason Burgess, Christian Dietz, Ryan Dawson, Nik Beug y otros. GPL-2.0-or-later.
import { add, sub, mulS, dot, cross, len, unit, tmv, transpose, mv, mm } from './math.js';
const PI = Math.PI, PI2 = 2 * PI, TWO_PI = PI2, PI05 = PI / 2, RAD = PI / 180, DEG = 180 / PI, LVDC_TIMESTEP = 0.01;
const SWITCH_SELECTOR_IU = 0, SWITCH_SELECTOR_SI = 1, SWITCH_SELECTOR_SII = 2, SWITCH_SELECTOR_SIVB = 3, STAGE_ORBIT_SIVB = 21, LAUNCH_STAGE_TWO_ISTG_JET = 10, FiringCommitEnable = 5, GuidanceReferenceFailureA = 0, GuidanceReferenceFailureB = 1, PRELAUNCH_STAGE = 0;
const V3 = (x, y, z) => [x, y, z], M3 = (a, b, c, d, e, f, g, h, i) => [[a, b, c], [d, e, f], [g, h, i]], mul = (a, b) => (Array.isArray(b[0]) ? mm(a, b) : mv(a, b)), fmod = (a, b) => a % b, slog = (a) => Math.log(Math.min(8, Math.max(0.125, a)));
export const K = {"INT1_CommandLVDARCA110Interrupt":0,"INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA":1,"INT3_RCA110AInterrupt":2,"INT4_SIVBEngineOutB":3,"INT5_SICOutboardEnginesCutoffA":4,"INT6_SIIEnginesCutoff":5,"INT7_GuidanceReferenceRelease":6,"INT8_CommandDecoderInterrupt":7,"INT9_TLCMemoryError":8,"INT10_DataReadyFromCIU":9,"INT11_Timer2Interrupt":10,"INT12_Timer1Interrupt":11,"DIN1_RCA110Sync":0,"DIN2_CommandDecoder":1,"DIN3_O2H2BurnerMalfunction":2,"DIN4_SpacecraftSeparation":3,"DIN5_SIVBEngineOutA":4,"DIN6_TLI_Inhibit":5,"DIN7_Spare":6,"DIN8_Spare":7,"DIN9_SCControlOfSaturn":8,"DIN10_SIISIVBSeparation":9,"DIN11_SICInboardEngineOutB":10,"DIN12_SICSIISeparation":11,"DIN13_SIIInboardEngineOut":12,"DIN14_SICOutboardEngineOut":13,"DIN15_SIIAftInterstageSeparation":14,"DIN16_GRRAlert":15,"DIN17_SICInboardEngineOutA":16,"DIN18_SICOutboardEngineCutoffB":17,"DIN19_SIIEnginesOut":18,"DIN20_SIVBIgnitionSequenceStart":19,"DIN21_SIIOutboardEngineOut":20,"DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB":21,"DIN23_SCInitiationOfSIVBEngineCutoff":22,"DIN24_Liftoff":23,"MC25_BeginTB6":0,"MC25_BeginTB5":1,"MC25_FirstSIVBCutoffCommand":2,"MC25_TerminalGuidanceFirstBurn":3,"MC25_SII_SIVB_Separation":8,"MC25_SIIInboardEngineOut":9,"MC25_SIIOutboardEngineOut":10,"MC25_SII_IGMBeforeEMRC":13,"MC25_SIISkirtSeparation":14,"MC25_SIICutoff":15,"MC25_SIC_OutboardEngineCutoff":16,"MC25_SIC_InboardEngineCutoff":17,"MC25_BeginTB3":18,"MC25_BeginTB2":19,"MC25_StopPitchManeuver":20,"MC25_StopRollManeuver":22,"MC25_StartPitchAndRollManeuver":23,"MC25_BeginTB1":24,"MC25_BeginTB0":25,"MC26_Preflight_Abort":0,"MC26_TB6b_Started":2,"MC26_StartTB6_DIN20":3,"MC26_StartTB6C":4,"MC26_First_TLI_Inhibited":5,"MC26_Second_TLI_Inhibited":6,"MC26_Guidance_Reference_Failure":7,"MC26_Memory_Failure":8,"MC26_TB6a_Started":9,"MC26_SMCActive":10,"MC26_SCInitOfSIISIVBSeparation":16,"MC26_SCControlAfterGRF":17,"MC26_SCInitOfSIVBCutoff":18,"MC26_TB7_Started":19,"MC26_SecondSIVBCutoffCommand":21,"MC26_TerminalGuidanceSecondBurn":22,"MC27_InhibitManeuver13":0,"MC27_InhibitManeuver11":1,"MC27_InhibitManeuver10":2,"MC27_InhibitManeuver9":3,"MC27_InhibitManeuver5":4,"MC27_InhibitManeuver4":5,"MC27_InhibitManeuver3":6,"MC27_H2OControlValveLogicActive":7,"MC27_AttHoldWrtInertialContRetFromSC":8,"MC27_AttHoldWrtLocalContRetFromSC":9,"MC27_TB8_Started":10,"MC27_TargetUpdateReceived":11,"MC27_TDE_Enable":12,"MC27_SCInControl":13,"MC27_InertialHoldInProgress":14,"MC27_TrackLocalHoriz":15,"MC27_TimeBaseUpdateAccepted":16,"MC27_DCSNavigationUpdateAccepted":17,"MC27_AntennaOmni":18,"MC27_AntennaHighGain":19,"MC27_AntennaLowGain":20,"MC27_CommManInTB8":21,"MC27_TB8EnableDCSCmdEnable":24,"MC27_PoweredFlightDCSInhibitRemoved":25,"MSKSSCLS1":2040,"MSKSSCLS3":16709632,"MSKSSWV":786432,"MSKSSS4C0":67108864,"MSKSSSPEC":33554432,"MSKSSTB6C":16777216,"MSKSSGNSS":8388608,"MSKSSSBLO":4194304,"MSKSSSBHI":2097152,"MSKSSSBOM":1048576,"MSKSSECSV":524288,"MSKSSECS1":262144,"MSKSST3A":131072,"MSKSSTB6D":65536,"MSKSSTB5A":32768,"MSKSSTB6A":1024,"MSKSSTB6B":512,"MSKSSS4C1":256,"MSKSSACQU":4,"MSKSSLI":2,"MSKSSCL3":16777216,"MSKSSCL1":8388608,"MSKSST6C":1048576};
const { INT1_CommandLVDARCA110Interrupt, INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA, INT3_RCA110AInterrupt, INT4_SIVBEngineOutB, INT5_SICOutboardEnginesCutoffA, INT6_SIIEnginesCutoff, INT7_GuidanceReferenceRelease, INT8_CommandDecoderInterrupt, INT9_TLCMemoryError, INT10_DataReadyFromCIU, INT11_Timer2Interrupt, INT12_Timer1Interrupt, DIN1_RCA110Sync, DIN2_CommandDecoder, DIN3_O2H2BurnerMalfunction, DIN4_SpacecraftSeparation, DIN5_SIVBEngineOutA, DIN6_TLI_Inhibit, DIN7_Spare, DIN8_Spare, DIN9_SCControlOfSaturn, DIN10_SIISIVBSeparation, DIN11_SICInboardEngineOutB, DIN12_SICSIISeparation, DIN13_SIIInboardEngineOut, DIN14_SICOutboardEngineOut, DIN15_SIIAftInterstageSeparation, DIN16_GRRAlert, DIN17_SICInboardEngineOutA, DIN18_SICOutboardEngineCutoffB, DIN19_SIIEnginesOut, DIN20_SIVBIgnitionSequenceStart, DIN21_SIIOutboardEngineOut, DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB, DIN23_SCInitiationOfSIVBEngineCutoff, DIN24_Liftoff, MC25_BeginTB6, MC25_BeginTB5, MC25_FirstSIVBCutoffCommand, MC25_TerminalGuidanceFirstBurn, MC25_SII_SIVB_Separation, MC25_SIIInboardEngineOut, MC25_SIIOutboardEngineOut, MC25_SII_IGMBeforeEMRC, MC25_SIISkirtSeparation, MC25_SIICutoff, MC25_SIC_OutboardEngineCutoff, MC25_SIC_InboardEngineCutoff, MC25_BeginTB3, MC25_BeginTB2, MC25_StopPitchManeuver, MC25_StopRollManeuver, MC25_StartPitchAndRollManeuver, MC25_BeginTB1, MC25_BeginTB0, MC26_Preflight_Abort, MC26_TB6b_Started, MC26_StartTB6_DIN20, MC26_StartTB6C, MC26_First_TLI_Inhibited, MC26_Second_TLI_Inhibited, MC26_Guidance_Reference_Failure, MC26_Memory_Failure, MC26_TB6a_Started, MC26_SMCActive, MC26_SCInitOfSIISIVBSeparation, MC26_SCControlAfterGRF, MC26_SCInitOfSIVBCutoff, MC26_TB7_Started, MC26_SecondSIVBCutoffCommand, MC26_TerminalGuidanceSecondBurn, MC27_InhibitManeuver13, MC27_InhibitManeuver11, MC27_InhibitManeuver10, MC27_InhibitManeuver9, MC27_InhibitManeuver5, MC27_InhibitManeuver4, MC27_InhibitManeuver3, MC27_H2OControlValveLogicActive, MC27_AttHoldWrtInertialContRetFromSC, MC27_AttHoldWrtLocalContRetFromSC, MC27_TB8_Started, MC27_TargetUpdateReceived, MC27_TDE_Enable, MC27_SCInControl, MC27_InertialHoldInProgress, MC27_TrackLocalHoriz, MC27_TimeBaseUpdateAccepted, MC27_DCSNavigationUpdateAccepted, MC27_AntennaOmni, MC27_AntennaHighGain, MC27_AntennaLowGain, MC27_CommManInTB8, MC27_TB8EnableDCSCmdEnable, MC27_PoweredFlightDCSInhibitRemoved, MSKSSCLS1, MSKSSCLS3, MSKSSWV, MSKSSS4C0, MSKSSSPEC, MSKSSTB6C, MSKSSGNSS, MSKSSSBLO, MSKSSSBHI, MSKSSSBOM, MSKSSECSV, MSKSSECS1, MSKSST3A, MSKSSTB6D, MSKSSTB5A, MSKSSTB6A, MSKSSTB6B, MSKSSS4C1, MSKSSACQU, MSKSSLI, MSKSSCL3, MSKSSCL1, MSKSST6C } = K;
export class LvdcEquations {
  PhaseActivator(init) {
    if (init) {
    this.DVIH.fill(true);
    this.DPM.fill(true);
    this.VOAC = this.v.GetLVIMUPIPARegisters();
    this.v.ZeroLVIMUPIPACounters();
    this.DVACT = this.RealTimeClock;
    this.DVRTC = this.TEX = this.POT = this.DVACT;
    this.TMM = this.TMR = this.DVERT = 0.0;
    this.DFIL1 = this.DFIL3 = true;
    this.DVIH[INT11_Timer2Interrupt] = false;
    this.DVIH[INT12_Timer1Interrupt] = false;
    this.DVIH[INT9_TLCMemoryError] = false;
    this.DVSST = 1.0e10;
    this.MLT = this.MLD = this.MIR;
    this.Timer1Interrupt(true);
    this.DVP = 1;
    this.BOOST = true;
    this.ModeCode25[MC25_BeginTB0] = true;
    this.LVDC_Timebase = 0;
    this.LVDC_TB_ETime = 0;
    this.DT_N = this.DT_N1;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    this.MSK5 = 0.48 * RAD;
    this.MSK6 = this.MSK16 = 15.3 * RAD;
    this.MSLIM1 = 0.04 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    this.T_L = this.RealTimeClock;
    this.TAS = this.TI = 0.0;
    this.ModeCode25[MC25_BeginTB0] = true;
    this.SystemTimeUpdateRoutine();
    this.DFIL1 = false;
    this.Timer2Counter = Math.trunc((4.03 / LVDC_TIMESTEP));
    for (this.i = 0; this.i < 11; this.i++) {
    this.T2STAT[this.i] = false;
    }
    if (true) {
    this.EPTABLE[1] = 2;
    this.EPTABLE[2] = -1;
    this.EPTABLE[3] = 4;
    this.EPTABLE[7] = 7;
    this.EPTABLE[10] = -1;
    this.EPTABLE[14] = 13;
    this.EPTABLE[15] = 14;
    this.EPTABLE[16] = 0;
    } else {
    this.EPTABLE[1] = -1;
    this.EPTABLE[2] = 3;
    this.EPTABLE[3] = -1;
    this.EPTABLE[7] = -1;
    this.EPTABLE[10] = -1;
    this.EPTABLE[14] = -1;
    this.EPTABLE[15] = -1;
    this.EPTABLE[16] = 15;
    }
    this.EventsProcessor(1);
    } else {
    this.Timer2Counter = 131070;
    for (this.i = 0; this.i < 11; this.i++) {
    this.T2STAT[this.i] = false;
    }
    this.DFIL1 = this.DFIL2 = true;
    this.DVIH[INT9_TLCMemoryError] = false;
    this.DVIH[INT12_Timer1Interrupt] = false;
    this.DVP = this.DVP + 1;
    }
    switch (this.DVP) {
    case 1:
    case 3:
    this.NISTAT[0] = true;
    this.NISTAT[1] = false;
    this.NISTAT[2] = true;
    this.NISTAT[3] = false;
    this.NISTAT[4] = true;
    this.NISTAT[5] = true;
    this.NISTAT[6] = false;
    this.NISTAT[7] = false;
    this.NISTAT[8] = false;
    this.NISTAT[9] = false;
    this.NISTAT[10] = false;
    this.NISTAT[11] = false;
    this.NISTAT[12] = false;
    this.NISTAT[13] = false;
    this.NISTAT[14] = false;
    this.NISTAT[15] = false;
    this.NISTAT[16] = false;
    this.NISTAT[17] = false;
    this.NISTAT[18] = true;
    this.NISTAT[19] = false;
    this.NISTAT[20] = true;
    for (let i = 0; i < 11; i++) {
    this.T2STAT[i] = false;
    }
    this.T2STAT[2] = true;
    this.Phase13ApplicationProgramInit();
    this.Timer2Interrupt(true);
    this.DFIL1 = this.DFIL2 = this.DFIL3 = false;
    this.DVIH[INT11_Timer2Interrupt] = false;
    break;
    case 2:
    case 4:
    this.T2STAT[2] = true;
    this.T2STAT[6] = true;
    this.T2STAT[7] = true;
    this.Phase24ApplicationProgramInit();
    this.Timer2Interrupt(true);
    this.DFIL1 = this.DFIL2 = this.DFIL3 = false;
    this.DVIH[INT11_Timer2Interrupt] = false;
    break;
    }
  }
  Phase13ApplicationProgramInit() {
    this.poweredflight = true;
    this.MLR = 25.0;
    this.MLD = this.MIR;
    if (this.DVP === 1) {
    this.NISTAT[12] = false;
    } else {
    this.NISTAT[12] = true;
    }
  }
  Phase24ApplicationProgramInit() {
    this.poweredflight = false;
    this.MLR = 10.0;
    this.MLD = this.MOR;
    this.ddotS = [...this.ddotG_act];
    this.DLTTL[6] = this.TAS + 8.0;
    this.DLTTL[7] = 0.0;
    if (this.DVP === 2) {
    this.T2STAT[8] = true;
    this.DLTTL[8] = this.TMM + 0.5;
    } else {
    this.T2STAT[8] = false;
    }
  }
  VariableLaunchWindow() {
    this.t_D = this.T_L - this.T_LO;
    if (this.t_D < this.t_DS1) {
    this.Azimuth = this.hx[0][0] + this.hx[0][1] * ((this.t_D - this.t_D1) / this.t_SD1) + this.hx[0][2] * Math.pow((this.t_D - this.t_D1) / this.t_SD1, 2) + this.hx[0][3] * Math.pow((this.t_D - this.t_D1) / this.t_SD1, 3) + this.hx[0][4] * Math.pow((this.t_D - this.t_D1) / this.t_SD1, 4);
    } else if (this.t_DS1 <= this.t_D && this.t_D < this.t_DS2) {
    this.Azimuth = this.hx[1][0] + this.hx[1][1] * ((this.t_D - this.t_D2) / this.t_SD2) + this.hx[1][2] * Math.pow((this.t_D - this.t_D2) / this.t_SD2, 2) + this.hx[1][3] * Math.pow((this.t_D - this.t_D2) / this.t_SD2, 3) + this.hx[1][4] * Math.pow((this.t_D - this.t_D2) / this.t_SD2, 4);
    } else {
    this.Azimuth = this.hx[2][0] + this.hx[2][1] * ((this.t_D - this.t_D3) / this.t_SD3) + this.hx[2][2] * Math.pow((this.t_D - this.t_D3) / this.t_SD3, 2) + this.hx[2][3] * Math.pow((this.t_D - this.t_D3) / this.t_SD3, 3) + this.hx[2][4] * Math.pow((this.t_D - this.t_D3) / this.t_SD3, 4);
    }
    if (this.i_op) {
    this.Inclination = this.fx[0] + this.fx[1] * (this.Azimuth - this.Azo) / this.Azs + this.fx[2] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 2) + this.fx[3] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 3) + this.fx[4] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 4) + this.fx[5] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 5) + this.fx[6] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 6);
    } else {
    this.Inclination = this.fxt[0] + this.fxt[1] * (this.t_D - this.t_D0) / this.t_S + this.fxt[2] * Math.pow((this.t_D - this.t_D0) / this.t_S, 2) + this.fxt[3] * Math.pow((this.t_D - this.t_D0) / this.t_S, 3) + this.fxt[4] * Math.pow((this.t_D - this.t_D0) / this.t_S, 4) + this.fxt[5] * Math.pow((this.t_D - this.t_D0) / this.t_S, 5) + this.fxt[6] * Math.pow((this.t_D - this.t_D0) / this.t_S, 6);
    }
    if (this.theta_N_op) {
    this.theta_N = this.gx[0] + this.gx[1] * (this.Azimuth - this.Azo) / this.Azs + this.gx[2] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 2) + this.gx[3] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 3) + this.gx[4] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 4) + this.gx[5] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 5) + this.gx[6] * Math.pow((this.Azimuth - this.Azo) / this.Azs, 6);
    } else {
    this.theta_N = this.gxt[0] + this.gxt[1] * (this.t_D - this.t_D0) / this.t_S + this.gxt[2] * Math.pow((this.t_D - this.t_D0) / this.t_S, 2) + this.gxt[3] * Math.pow((this.t_D - this.t_D0) / this.t_S, 3) + this.gxt[4] * Math.pow((this.t_D - this.t_D0) / this.t_S, 4) + this.gxt[5] * Math.pow((this.t_D - this.t_D0) / this.t_S, 5) + this.gxt[6] * Math.pow((this.t_D - this.t_D0) / this.t_S, 6);
    }
    this.Azimuth *= RAD;
    this.Inclination *= RAD;
    this.theta_N *= RAD;
  }
  NonInterruptSequencer(phase13) {
    if (phase13) {
    if (this.NISTAT[0]) {
    this.AccelerometerRead();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[1]) {
    this.SimulatedAccelerometers();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[2]) {
    this.AccelerometerProcessing();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[3]) {
    this.FMCalculations();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[4]) {
    this.DiscreteProcessor();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[5]) {
    this.BoostNavigation();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[6]) {
    this.RestartCalculations();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[7]) {
    this.PhaseActivator(false);
    return;
    }
    if (this.NISTAT[8]) {
    this.TimeTiltGuidance();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[9]) {
    this.ChiComputations(2);
    this.PeriodicProcessor();
    }
    if (this.NISTAT[10]) {
    this.IterativeGuidanceMode();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[12]) {
    this.OrbitGuidance();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[14]) {
    this.TimeToGoToRestartAndBetaTest();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[16]) {
    this.StartTimeBase1(1);
    this.PeriodicProcessor();
    }
    if (this.NISTAT[17]) {
    this.CheckTimeBase57();
    this.PeriodicProcessor();
    }
    if (this.NISTAT[18]) {
    this.MinorLoopSupport();
    this.PeriodicProcessor();
    }
    } else {
    }
  }
  SystemTimeUpdateRoutine() {
    this.DVRTC = this.RealTimeClock;
    this.TMM = this.DVRTC - this.T_L;
    this.LVDC_TB_ETime = this.DVTRR = this.TMM - this.TMR;
  }
  TimeBaseChangeRoutine() {
    this.TMR = this.TI = this.RealTimeClock - this.T_L;
    this.SystemTimeUpdateRoutine();
    this.EventsProcessor(1);
    this.SwitchSelectorProcessor(2);
  }
  InterruptProcessing() {
    this.Timer1Counter--;
    if (this.Timer1Counter < 0)
    this.Timer1Counter = 403;
    if (this.Timer1Counter === 0) {
    this.Timer1Overflow = true;
    }
    if (this.Timer2Counter > 0) {
    this.Timer2Counter--;
    if (this.Timer2Counter === 0) {
    this.Timer2Overflow = true;
    }
    }
    for (let i = 0; i < 12; i++) {
    if (this.InterruptState[i] === false && this.DVIH[i] === false && this.GetInterrupt(i)) {
    this.InterruptState[i] = true;
    this.ProcessInterrupt(i);
    } else if (this.InterruptState[i] && this.GetInterrupt(i) === false) {
    this.InterruptState[i] = false;
    }
    }
  }
  GetInterrupt(rupt) {
    switch (rupt) {
    case INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA:
    return this.v.SCInitiationOfSIISIVBSeparation();
    break;
    case INT4_SIVBEngineOutB:
    return this.v.GetSIVBEngineOutB();
    break;
    case INT5_SICOutboardEnginesCutoffA:
    return this.v.GetSIPropellantDepletionEngineCutoff();
    break;
    case INT6_SIIEnginesCutoff:
    return this.v.GetSIIPropellantDepletionEngineCutoff();
    break;
    case INT7_GuidanceReferenceRelease:
    return this.v.GetCMCSIVBCutoff();
    break;
    case INT11_Timer2Interrupt:
    return this.Timer2Overflow;
    break;
    case INT12_Timer1Interrupt:
    return this.Timer1Overflow;
    break;
    }
    return false;
  }
  ProcessInterrupt(rupt) {
    switch (rupt) {
    case INT11_Timer2Interrupt:
    this.Timer2Overflow = false;
    this.Timer2Interrupt(false);
    this.InterruptState[INT11_Timer2Interrupt] = false;
    break;
    case INT12_Timer1Interrupt:
    this.Timer1Overflow = false;
    this.Timer1Interrupt(false);
    this.InterruptState[INT12_Timer1Interrupt] = false;
    break;
    default:
    this.ProcessExternalInterrupt(rupt);
    break;
    }
  }
  ProcessExternalInterrupt(rupt) {
    this.DFIL2 = this.DFIL3 = true;
    switch (rupt) {
    case INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA:
    this.SCInitiationOfSIISIVBSeparationInterrupt();
    break;
    case INT4_SIVBEngineOutB:
    this.CheckTimeBase57();
    break;
    case INT5_SICOutboardEnginesCutoffA:
    this.StartTimeBase3();
    break;
    case INT6_SIIEnginesCutoff:
    this.StartTimeBase4();
    if (this.SIIOrbitInsertion)
    this.StartTimebase5();
    break;
    case INT7_GuidanceReferenceRelease:
    if (this.LVDC_Timebase === 6) {
    if (this.ModeCode26[MC26_SecondSIVBCutoffCommand] === false) {
    this.ModeCode26[MC26_SecondSIVBCutoffCommand] = true;
    this.DVASW = this.DVASW | MSKSSS4C1;
    this.SwitchSelectorProcessor(0);
    }
    }
    break;
    }
    this.DFIL2 = this.DFIL3 = false;
  }
  Timer1Interrupt(timer1schedule) {
    if (timer1schedule === false) {
    this.DFIL3 = true;
    switch (this.GST1M) {
    case 0:
    case 1:
    case 2:
    this.MinorLoop(this.MLM);
    break;
    default:
    this.SwitchSelectorProcessor(this.SSM - 3);
    break;
    }
    this.DFIL3 = false;
    }
    if (this.MLT <= this.TMM) {
    this.Timer1Counter = 1;
    this.GST1M = this.MLM;
    } else {
    if (this.MLT <= this.DVSST + LVDC_TIMESTEP / 2.0) {
    this.Timer1Counter = Math.trunc((Math.round((this.MLT - this.TMM) / LVDC_TIMESTEP)));
    this.GST1M = this.MLM;
    } else {
    this.GST1M = this.SSM;
    if (this.DVSST <= this.TMM) {
    this.Timer1Counter = 1;
    } else {
    this.Timer1Counter = Math.trunc((Math.round((this.DVSST - this.TMM) / LVDC_TIMESTEP)));
    }
    }
    }
    if (this.Timer1Counter < 1) {
    this.Timer1Counter = 1;
    }
  }
  Timer2Interrupt(timer2schedule) {
    if (timer2schedule === false) {
    this.DVIH[INT11_Timer2Interrupt] = true;
    this.DFIL1 = true;
    switch (this.DGST2) {
    case 0:
    break;
    case 1:
    break;
    case 2:
    this.EventsProcessor(0);
    break;
    case 3:
    break;
    case 4:
    this.ModeCode27[MC27_DCSNavigationUpdateAccepted] = false;
    this.TAS = this.NUPTIM;
    this.PosS = [...this.Pos_Nav];
    this.DotS = [...this.Vel_Nav];
    this.ddotS = this.OrbitalNavigationAcceleration(this.PosS, this.DotS, this.CurrentAttitude);
    this.R = len(this.PosS);
    this.V = len(this.DotS);
    this.CG = len(this.ddotS);
    this.T2STAT[4] = false;
    this.DLTTL[4] = 0.0;
    break;
    case 5:
    break;
    case 6:
    this.PhaseIIandIVControl(1);
    break;
    case 7:
    this.PhaseIIandIVControl(2);
    break;
    case 8:
    this.PhaseIIandIVControl(3);
    break;
    case 9:
    break;
    case 10:
    break;
    }
    this.DFIL1 = false;
    this.DVIH[INT11_Timer2Interrupt] = false;
    }
    this.DGST2 = 11;
    this.DV2TG = this.TMM + 4.03;
    for (let i = 0; i < 11; i++) {
    if (this.T2STAT[i]) {
    if (this.DLTTL[i] < this.DV2TG) {
    this.DGST2 = i;
    this.DV2TG = this.DLTTL[i];
    }
    }
    }
    this.Timer2Counter = Math.trunc((Math.round((this.DV2TG - this.TMM) / LVDC_TIMESTEP)));
    if (this.Timer2Counter < 1) {
    this.Timer2Counter = 1;
    }
    if (timer2schedule) {
    } else {
    }
  }
  AccelerometerRead() {
    this.DVAC = this.v.GetLVIMUPIPARegisters();
    this.v.ZeroLVIMUPIPACounters();
    let TEMP = this.TAS;
    this.TAS = this.TMM;
    this.LVDC_TB_ETime = this.TAS - this.TI;
    this.dt_c = this.TAS - TEMP;
    this.ModeCode24 = 0;
    this.DVCA[1] = (this.PCommandedAttitude[2] + this.VCCZA) / 2.0;
    if (Math.abs(this.PCommandedAttitude[2] - this.VCCZA) > PI05) {
    this.DVCA[1] = this.DVCA[1] + PI;
    if (this.DVCA[1] >= PI2) {
    this.DVCA[1] -= PI2;
    }
    }
    this.DVCA[0] = (this.PCommandedAttitude[1] + this.VCCYA) / 2.0;
    if (Math.abs(this.PCommandedAttitude[1] - this.VCCYA) > PI05) {
    this.DVCA[0] = this.DVCA[0] + PI;
    if (this.DVCA[0] >= PI2) {
    this.DVCA[0] -= PI2;
    }
    }
    this.VCCZA = this.PCommandedAttitude[2];
    this.VCCYA = this.PCommandedAttitude[1];
    this.DVDA = [...(this.DVDB = sub(this.DVAC, this.VOAC))];
    this.VOAC = [...this.DVAC];
  }
  SimulatedAccelerometers() {
    
  }
  AccelerometerProcessing() {
    this.DotM_act = add(this.DotM_act, this.DVAC);
  }
  FMCalculations() {
    this.ddotM_act = mulS((sub(this.DotM_act, this.DotM_last)), 1 / (this.dt_c));
    this.Fm = len(this.ddotM_act);
    this.MF[0] = 1.0 / this.Fm;
    let MFKP;
    if (this.LVDC_Timebase === 3) {
    MFKP = this.MFK;
    } else {
    MFKP = this.S4MFK;
    }
    let MFSTEMP = MFKP[0] * this.MF[0] + MFKP[1] * this.MF[1] + MFKP[2] * this.MF[2] + MFKP[3] * this.MF[3] + MFKP[4] * this.MF[4] + MFKP[5] * this.MFSArr[0] + MFKP[6] * this.MFSArr[1] + MFKP[7] * this.MFSArr[2] + MFKP[8] * this.MFSArr[3];
    if (MFSTEMP - this.MFS > 0.005) {
    this.MFS = this.MFS + 0.005;
    } else if (MFSTEMP - this.MFS < -0.005) {
    this.MFS = this.MFS - 0.005;
    } else {
    this.MFS = MFSTEMP;
    }
    if (this.MFS > 0.25) {
    this.MFS = 0.25;
    }
    this.MFSArr[3] = this.MFSArr[2];
    this.MFSArr[2] = this.MFSArr[1];
    this.MFSArr[1] = this.MFSArr[0];
    this.MFSArr[0] = this.MFS;
    this.MF[4] = this.MF[3];
    this.MF[3] = this.MF[2];
    this.MF[2] = this.MF[1];
    this.MF[1] = this.MF[0];
  }
  DiscreteProcessor() {
    if (this.DVP === 1) {
    this.DiscreteProcessor1();
    this.DiscreteProcessor2();
    }
    if (this.DVP === 1 || this.DVP === 3) {
    this.DiscreteProcessor3();
    }
    if (this.ModeCode26[MC26_Guidance_Reference_Failure] && this.v.GetCMCSIVBTakeover() && this.v.GetSCControlPoweredFlight() && !this.ModeCode26[MC26_SCControlAfterGRF]) {
    this.ModeCode26[MC26_SCControlAfterGRF] = true;
    }
    if (!this.ModeCode27[MC27_SCInControl] && this.v.GetCMCSIVBTakeover()) {
    if ((this.LVDC_Timebase === 5 || this.LVDC_Timebase === 7) && this.LVDC_TB_ETime > 5.0) {
    this.ModeCode27[MC27_SCInControl] = true;
    } else if (this.ModeCode26[MC26_Guidance_Reference_Failure] && this.v.GetSCControlPoweredFlight()) {
    this.ModeCode27[MC27_SCInControl] = true;
    }
    } else if (this.ModeCode27[MC27_SCInControl] && !this.ModeCode26[MC26_SCControlAfterGRF] && !this.v.GetCMCSIVBTakeover()) {
    this.ModeCode27[MC27_SCInControl] = false;
    if (this.ModeCode27[MC27_TrackLocalHoriz] || this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC]) {
    this.CommandedAttitude[0] = this.CurrentAttitude[0];
    this.sin_chi_Yit = Math.sin(this.CurrentAttitude[1]);
    this.cos_chi_Yit = Math.cos(this.CurrentAttitude[1]);
    this.sin_chi_Zit = Math.sin(this.CurrentAttitude[2]);
    this.cos_chi_Zit = Math.cos(this.CurrentAttitude[2]);
    let P4 = [0, 0, 0];
    P4 = mul(this.MX_G, V3(this.cos_chi_Yit * this.cos_chi_Zit, this.sin_chi_Zit, -this.sin_chi_Yit * this.cos_chi_Zit));
    this.alpha_2 = Math.atan2(P4[1], Math.sqrt(1.0 - P4[1] * P4[1]));
    this.Pos4 = mul(this.MX_G, this.R_OG);
    this.alpha_1 = Math.atan2(this.Pos4[2], this.Pos4[0]) + Math.atan2(-P4[2], P4[0]) + PI05;
    this.ModeCode27[MC27_AttHoldWrtInertialContRetFromSC] = false;
    this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC] = true;
    } else {
    this.CommandedAttitude = [...(this.PCommandedAttitude = [...this.CurrentAttitude])];
    this.ModeCode27[MC27_AttHoldWrtInertialContRetFromSC] = true;
    this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC] = false;
    }
    this.ModeCode27[MC27_InertialHoldInProgress] = false;
    this.ModeCode27[MC27_TrackLocalHoriz] = false;
    }
    if (this.DPM[DIN23_SCInitiationOfSIVBEngineCutoff] === false && this.v.GetCMCSIVBCutoff()) {
    if (this.ModeCode26[MC26_SecondSIVBCutoffCommand] === false) {
    this.ModeCode26[MC26_SecondSIVBCutoffCommand] = true;
    this.DVASW = this.DVASW | MSKSSS4C1;
    this.SwitchSelectorProcessor(0);
    }
    }
    if (this.DPM[DIN3_O2H2BurnerMalfunction] === false && this.v.GetSIVBO2H2BurnerMalfunction()) {
    }
    if (this.KSSINDXTB7A > 0 && this.DPM[DIN4_SpacecraftSeparation] === false && this.v.SpacecraftSeparationIndication()) {
    this.DPM[DIN4_SpacecraftSeparation] = true;
    this.DVASW = this.DVASW | MSKSSTB5A;
    this.SwitchSelectorProcessor(0);
    }
  }
  DiscreteProcessor1() {
    let fail = false;
    if (this.DPM[DIN11_SICInboardEngineOutB] === false && this.v.GetSICInboardEngineCutoff()) {
    fail = true;
    this.DPM[DIN11_SICInboardEngineOutB] = true;
    this.ModeCode25[MC25_SIC_InboardEngineCutoff] = true;
    }
    if (this.DPM[DIN14_SICOutboardEngineOut] === false && this.v.GetSIOutboardEngineOut()) {
    fail = true;
    this.DPM[DIN14_SICOutboardEngineOut] = true;
    this.ModeCode25[MC25_SIC_OutboardEngineCutoff] = true;
    }
    if (fail) {
    if (this.T_EO1 === 0) {
    this.T_EO1 = this.TAS - this.TB1;
    }
    }
  }
  DiscreteProcessor2() {
    let fail = false;
    if (this.DPM[DIN13_SIIInboardEngineOut] === false && this.v.GetSIIInboardEngineOut()) {
    fail = true;
    this.DPM[DIN13_SIIInboardEngineOut] = true;
    this.ModeCode25[MC25_SIIInboardEngineOut] = true;
    }
    if (this.DPM[DIN21_SIIOutboardEngineOut] === false && this.v.GetSIIOutboardEngineOut()) {
    fail = true;
    this.DPM[DIN21_SIIOutboardEngineOut] = true;
    this.ModeCode25[MC25_SIIOutboardEngineOut] = true;
    }
    if (this.DPM[DIN19_SIIEnginesOut] === false && this.DVIH[INT6_SIIEnginesCutoff] === false && this.v.GetSIIEnginesOut()) {
    this.StartTimeBase4();
    if (this.SIIOrbitInsertion)
    this.StartTimebase5();
    }
    if (fail) {
    if (this.T_EO2 === 0) {
    this.T_EO2 = 1;
    if (this.ModeCode25[MC25_SII_IGMBeforeEMRC] === false) {
    this.T_0 = this.t_21 + this.dt_LET - this.TMM;
    this.T_1 = (this.T_0 / 4) + ((5 * this.T_1) / 4);
    if (this.SIICenterEngineCutoff === false) {
    this.T_2 = 5.0 * this.T_2 / 4.0;
    this.tau2 = 5.0 * this.tau2 / 4.0;
    }
    } else {
    this.T_1 = 5.0 * this.T_1 / 4.0;
    if (this.SIICenterEngineCutoff === false) {
    this.T_2 = 5.0 * this.T_2 / 4.0;
    this.tau2 = 5.0 * this.tau2 / 4.0;
    }
    }
    }
    }
  }
  DiscreteProcessor3() {
    if (this.directstagereset && this.v.SCInitiationOfSIISIVBSeparation() === false) {
    this.directstagereset = false;
    }
    if (this.DPM[DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB] === false && this.directstagereset === false && this.v.SCInitiationOfSIISIVBSeparation()) {
    this.SCInitiationOfSIISIVBSeparationInterrupt();
    }
  }
  BoostNavigation() {
    this.PosS = add(add(this.PosS, mulS(mulS((add(this.DotM_act, this.DotM_last)), this.dt_c), 1 / (2.0))), mulS((add(this.DotG_last, mulS(mulS(this.ddotG_last, this.dt_c), 1 / (2.0)))), this.dt_c));
    this.R = len(this.PosS);
    this.ddotG_act = this.GravitationSubroutine(this.PosS, true);
    this.CG = len(this.ddotG_act);
    this.DotG_act = add(this.DotG_last, mulS(mulS((add(this.ddotG_act, this.ddotG_last)), this.dt_c), 1 / (2.0)));
    this.DotS = add(this.DotM_act, this.DotG_act);
    this.VOLD = this.V;
    this.V = len(this.DotS);
    this.DotM_last = [...this.DotM_act];
    this.DotG_last = [...this.DotG_act];
    this.ddotG_last = [...this.ddotG_act];
  }
  TimeTiltGuidance() {
    this.t_clock = this.TAS - this.TB1;
    if (this.ModeCode25[MC25_StartPitchAndRollManeuver] === false && ((this.PosS[0] - this.a) > 137 || this.t_clock > this.t_1)) {
    this.ModeCode25[MC25_StartPitchAndRollManeuver] = true;
    }
    if (this.ModeCode25[MC25_StopRollManeuver] === false && (this.CurrentAttitude[0] < 0.5 * RAD || this.CurrentAttitude[0] > 359.5 * RAD)) {
    this.ModeCode25[MC25_StopRollManeuver] = true;
    }
    if (this.ModeCode25[MC25_StartPitchAndRollManeuver]) {
    this.CommandedAttitude[0] = 0;
    this.CommandedAttitude[2] = 0;
    if (this.t_clock > this.TMEFRZ) {
    let x = 0;
    let y = 0;
    let Tc = this.t_clock - this.dT_F;
    let cmd = 0;
    if (Tc < this.T_S1) {
    x = 1;
    }
    if (this.T_S1 <= Tc && Tc < this.T_S2) {
    x = 2;
    }
    if (this.T_S2 <= Tc && Tc < this.T_S3) {
    x = 3;
    }
    if (this.T_S3 <= Tc) {
    x = 4;
    }
    while (y <= 4) {
    cmd += (this.Fx[x][y] * (Math.pow(Tc, y)));
    y++;
    }
    this.CommandedAttitude[1] = cmd * RAD;
    if (this.t_clock > this.t_4 && this.T_EO1 > 0.0 && this.T_EO1 < this.t_5 && this.dT_F === 0.0) {
    if (this.T_EO1 <= this.t_2) {
    this.dT_F = this.t_3;
    }
    if (this.t_2 < this.T_EO1 && this.T_EO1 <= this.t_4) {
    this.dT_F = (this.B_11 * this.T_EO1) + this.B_12;
    }
    if (this.t_4 < this.T_EO1 && this.T_EO1 <= this.t_5) {
    this.dT_F = (this.B_21 * this.T_EO1) + this.B_22;
    }
    if (this.t_5 < this.T_EO1) {
    this.dT_F = 0;
    }
    this.TMEFRZ = this.t_clock + this.dT_F;
    this.T_ar = this.T_ar + this.dT_F;
    }
    }
    if (this.t_clock >= this.T_ar) {
    this.NISTAT[8] = false;
    this.ModeCode25[MC25_StopPitchManeuver] = true;
    }
    }
  }
  SSTUPQ(BIAS) {
    this.TEMP = this.RealTimeClock;
    this.DVTRB = this.DVTGB + this.DVTRR + (this.TEMP - this.DVRTC);
    this.VSSTM = BIAS + this.DVTRR + (this.TEMP - this.DVRTC);
    this.DVSST = this.VSSTM + this.TMR;
    if (this.DFIL3 === false) {
    this.Timer1Interrupt(true);
    }
  }
  AdvanceToNextSSRoutine() {
    if (this.FTADV) {
    this.SST1PTR++;
    } else {
    this.SST2PTR++;
    }
    this.SSSelectionAndSetupRoutine();
  }
  PeriodicProcessor() {
    
  }
  MinorLoop(entry) {
    this.CutoffLogic();
    if (entry === 2 && this.LVDC_Timebase === 0 && this.DPM[DIN24_Liftoff] === false && this.v.GetLiftoff()) {
    this.StartTimeBase1(0);
    }
    if (this.ModeCode26[MC26_Guidance_Reference_Failure] === false) {
    if (this.LVDC_Timebase > 0 && this.v.GetLVIMUFailure()) {
    this.ModeCode26[MC26_Guidance_Reference_Failure] = true;
    this.v.SetOutputRegisterBit(GuidanceReferenceFailureA, true);
    this.v.SetOutputRegisterBit(GuidanceReferenceFailureB, true);
    }
    if (!this.ModeCode26[MC26_Guidance_Reference_Failure]) {
    this.CurrentAttitude = this.v.GetLVIMUAttitude();
    }
    }
    if (this.ModeCode27[MC27_SCInControl] || this.ModeCode26[MC26_SCControlAfterGRF]) {
    this.PCommandedAttitude = [...(this.CommandedAttitude = [...this.CurrentAttitude])];
    this.AttitudeError = [...(this.AttitudeErrorOld = V3(0.0, 0.0, 0.0))];
    } else if (!this.ModeCode26[MC26_Guidance_Reference_Failure]) {
    this.PCommandedAttitude = add(this.PCommandedAttitude, this.DChi_apo);
    for (let i = 0; i < 3; i++) {
    if (this.PCommandedAttitude[i] >= PI2) {
    this.PCommandedAttitude[i] -= PI2;
    }
    if (this.PCommandedAttitude[i] < 0) {
    this.PCommandedAttitude[i] += PI2;
    }
    }
    this.DeltaAtt[0] = fmod((this.CurrentAttitude[0] - this.PCommandedAttitude[0] + TWO_PI), TWO_PI);
    if (this.DeltaAtt[0] > PI) {
    this.DeltaAtt[0] -= TWO_PI;
    }
    this.DeltaAtt[1] = fmod((this.CurrentAttitude[1] - this.PCommandedAttitude[1] + TWO_PI), TWO_PI);
    if (this.DeltaAtt[1] > PI) {
    this.DeltaAtt[1] -= TWO_PI;
    }
    this.DeltaAtt[2] = fmod((this.CurrentAttitude[2] - this.PCommandedAttitude[2] + TWO_PI), TWO_PI);
    if (this.DeltaAtt[2] > PI) {
    this.DeltaAtt[2] -= TWO_PI;
    }
    this.AttitudeError[0] = -(this.DeltaAtt[0] + this.A3 * this.DeltaAtt[1]);
    this.AttitudeError[1] = -(this.A1 * this.DeltaAtt[1] + this.A2 * this.DeltaAtt[2]);
    this.AttitudeError[2] = -(-this.A4 * this.DeltaAtt[1] + this.A5 * this.DeltaAtt[2]);
    if (Math.abs(this.AttitudeError[0]) > this.MSK16) {
    if (this.AttitudeError[0] > 0) {
    this.AttitudeError[0] = this.MSK16;
    } else {
    this.AttitudeError[0] = -this.MSK16;
    }
    }
    if (Math.abs(this.AttitudeError[1]) > this.MSK6) {
    if (this.AttitudeError[1] > 0) {
    this.AttitudeError[1] = this.MSK6;
    } else {
    this.AttitudeError[1] = -this.MSK6;
    }
    }
    if (Math.abs(this.AttitudeError[2]) > this.MSK6) {
    if (this.AttitudeError[2] > 0) {
    this.AttitudeError[2] = this.MSK6;
    } else {
    this.AttitudeError[2] = -this.MSK6;
    }
    }
    for (let i = 0; i < 3; i++) {
    if (this.AttitudeError[i] - this.AttitudeErrorOld[i] > this.MSK5) {
    this.AttitudeError[i] = this.AttitudeErrorOld[i] + this.MSK5;
    this.DFSMC = false;
    } else if (this.AttitudeError[i] - this.AttitudeErrorOld[i] < -this.MSK5) {
    this.AttitudeError[i] = this.AttitudeErrorOld[i] - this.MSK5;
    this.DFSMC = false;
    }
    }
    this.AttitudeErrorOld = [...this.AttitudeError];
    }
    if (this.LVDC_Timebase > 0) {
    this.v.SetFCCAttitudeError(this.AttitudeError);
    } else {
    this.v.SetFCCAttitudeError(V3(0, 0, 0));
    }
    this.MLT = this.TMM + this.MLD;
  }
  CutoffLogic() {
    if (this.HSL) {
    if ((this.S4B_IGN && this.ModeCode25[MC25_FirstSIVBCutoffCommand] === false) || (this.S4B_REIGN && this.ModeCode26[MC26_SecondSIVBCutoffCommand] === false)) {
    if (this.T_CO - this.TMM <= 0.02) {
    this.SwitchSelectorProcessor(8);
    if (this.S4B_IGN) {
    this.ModeCode25[MC25_FirstSIVBCutoffCommand] = true;
    } else {
    this.ModeCode26[MC26_SecondSIVBCutoffCommand] = true;
    }
    }
    }
    }
  }
  MinorLoopSupport() {
    this.DChi = sub(this.CommandedAttitude, this.PCommandedAttitude);
    for (let i = 0; i < 3; i++) {
    if (this.DChi[i] > PI) {
    this.DChi[i] -= PI2;
    } else if (this.DChi[i] < -PI) {
    this.DChi[i] += PI2;
    }
    }
    this.DChi_apo[0] = (this.DChi[0]) / (this.MLR * this.DT_N);
    this.DChi_apo[1] = (this.DChi[1]) / (this.MLR * this.DT_N);
    this.DChi_apo[2] = (this.DChi[2]) / (this.MLR * this.DT_N);
    if (Math.abs(this.DChi_apo[0]) > this.MSLIM1) {
    if (this.DChi_apo[0] > 0) {
    this.DChi_apo[0] = this.MSLIM1;
    } else {
    this.DChi_apo[0] = -this.MSLIM1;
    }
    }
    if (Math.abs(this.DChi_apo[1]) > this.MSLIM2) {
    if (this.DChi_apo[1] > 0) {
    this.DChi_apo[1] = this.MSLIM2;
    } else {
    this.DChi_apo[1] = -this.MSLIM2;
    }
    }
    if (Math.abs(this.DChi_apo[2]) > this.MSLIM2) {
    if (this.DChi_apo[2] > 0) {
    this.DChi_apo[2] = this.MSLIM2;
    } else {
    this.DChi_apo[2] = -this.MSLIM2;
    }
    }
    this.Chi_xp_apo = this.PCommandedAttitude[0] + this.DChi_apo[0] * this.MLR * this.DT_N;
    this.Chi_zp_apo = this.PCommandedAttitude[2] + this.DChi_apo[2] * this.MLR * this.DT_N;
    this.theta_xa = 0.5 * (this.Chi_xp_apo + this.CurrentAttitude[0]);
    if (Math.abs(this.Chi_xp_apo - this.CurrentAttitude[0]) > PI05) {
    this.theta_xa += PI;
    }
    if (this.theta_xa >= PI2) {
    this.theta_xa -= PI2;
    }
    this.theta_za = 0.5 * (this.Chi_zp_apo + this.CurrentAttitude[2]);
    if (Math.abs(this.Chi_zp_apo - this.CurrentAttitude[2]) > PI05) {
    this.theta_za += PI;
    }
    if (this.theta_za >= PI2) {
    this.theta_za -= PI2;
    }
    this.A1 = Math.cos(this.theta_xa) * Math.cos(this.theta_za);
    this.A2 = Math.sin(this.theta_xa);
    this.A3 = Math.sin(this.theta_za);
    this.A4 = Math.sin(this.theta_xa) * Math.cos(this.theta_za);
    this.A5 = Math.cos(this.theta_xa);
  }
  StartTimeBase1(entry) {
    if (entry === 1) {
    if (this.LVDC_TB_ETime > 150.0) {
    this.LVDC_Stop = true;
    return;
    }
    return;
    }
    this.LVDC_Timebase = 1;
    this.TimeBaseChangeRoutine();
    this.TB1 = this.TI;
    this.DT_N = this.DT_N2;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    this.ModeCode25[MC25_BeginTB1] = true;
    this.v.SwitchSelector(SWITCH_SELECTOR_SI, 0);
    this.v.SetOutputRegisterBit(FiringCommitEnable, false);
    if (this.MLM === 2) {
    this.MLM = 0;
    }
    this.DPM[DIN24_Liftoff] = true;
    this.NISTAT[16] = false;
  }
  StartTimeBase2() {
    if (this.ModeCode26[MC26_Guidance_Reference_Failure] === false && this.DotS[2] < 500.0) {
    this.LVDC_Stop = true;
    return;
    }
    this.LVDC_Timebase = 2;
    this.TimeBaseChangeRoutine();
    this.TB2 = this.TI;
    this.ModeCode25[MC25_BeginTB2] = true;
    this.DPM[DIN11_SICInboardEngineOutB] = true;
  }
  StartTimeBase3() {
    this.LVDC_Timebase = 3;
    this.TimeBaseChangeRoutine();
    this.TB3 = this.TI;
    this.ModeCode25[MC25_BeginTB3] = true;
    this.DVIH[INT5_SICOutboardEnginesCutoffA] = true;
    this.DPM[DIN18_SICOutboardEngineCutoffB] = true;
  }
  StartTimeBase4() {
    this.S2_BURNOUT = true;
    this.MRS = false;
    this.LVDC_Timebase = 4;
    this.TimeBaseChangeRoutine();
    this.TB4 = this.TI;
    this.DVIH[INT6_SIIEnginesCutoff] = true;
    this.DPM[DIN19_SIIEnginesOut] = true;
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = true;
    this.DPM[DIN13_SIIInboardEngineOut] = true;
    this.DPM[DIN21_SIIOutboardEngineOut] = true;
    this.ModeCode25[MC25_SIIInboardEngineOut] = true;
    this.ModeCode25[MC25_SIIOutboardEngineOut] = true;
    this.NISTAT[3] = false;
  }
  CheckTimeBase57() {
    let cut = 0;
    if (this.DVIH[INT4_SIVBEngineOutB] === false && this.v.GetSIVBEngineOutB())
    cut++;
    if (this.DPM[DIN5_SIVBEngineOutA] === false && this.v.GetSIVBEngineOutA())
    cut++;
    if (this.S4B_IGN) {
    if (this.ModeCode25[MC25_FirstSIVBCutoffCommand]) {
    cut++;
    }
    } else if (this.S4B_REIGN) {
    if (this.ModeCode26[MC26_SecondSIVBCutoffCommand]) {
    cut++;
    }
    }
    if (this.V < this.VOLD + 1.0) {
    cut++;
    }
    if (cut >= 2) {
    if (this.Direct_Ascent) {
    this.v.SetStage(STAGE_ORBIT_SIVB);
    this.v.TLIBegun();
    this.StartTimebase7();
    } else {
    if (this.LVDC_Timebase === 4 || this.LVDC_Timebase === 40) {
    this.StartTimebase5();
    } else if (this.LVDC_Timebase === 6) {
    this.StartTimebase7();
    }
    }
    }
  }
  SCInitiationOfSIISIVBSeparationInterrupt() {
    this.directstagereset = true;
    if (this.LVDC_Timebase === 3) {
    this.StartTimebase4A();
    } else {
    if (this.ModeCode26[MC26_SCInitOfSIVBCutoff] === false) {
    this.DVASW = this.DVASW | MSKSSS4C1;
    this.SwitchSelectorProcessor(0);
    this.ModeCode26[MC26_SCInitOfSIVBCutoff] = true;
    }
    }
  }
  StartTimebase4A() {
    this.v.SetStage(LAUNCH_STAGE_TWO_ISTG_JET);
    this.S2_BURNOUT = true;
    this.MRS = false;
    this.LVDC_Timebase = 40;
    this.TimeBaseChangeRoutine();
    this.TB4a = this.TI;
    this.Tt_3 = this.Tt_3 + this.Cf * (this.V_S2T - this.V) + this.dT_cost;
    this.T_1 = 0;
    this.T_2 = 0;
    this.T_c = 0;
    this.T_1c = 0;
    this.Tt_T = this.Tt_3;
    this.ROV = this.ROVs;
    this.DVIH[INT6_SIIEnginesCutoff] = true;
    this.DPM[DIN19_SIIEnginesOut] = true;
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = true;
    this.DPM[DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB] = true;
    this.DPM[DIN13_SIIInboardEngineOut] = true;
    this.DPM[DIN21_SIIOutboardEngineOut] = true;
    this.ModeCode25[MC25_SIIInboardEngineOut] = true;
    this.ModeCode25[MC25_SIIOutboardEngineOut] = true;
    this.ModeCode26[MC26_SCInitOfSIISIVBSeparation] = true;
    this.NISTAT[3] = false;
  }
  StartTimebase5() {
    this.LVDC_Timebase = 5;
    this.NISTAT[17] = false;
    if (this.ModeCode25[MC25_BeginTB5]) {
    this.DT_N = this.DT_N6;
    this.MS25DT = 10.0 * this.DT_N;
    this.MS04DT = 0.1 / this.DT_N;
    this.MSLIM1 = 0.06 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    this.TB6 = 100000;
    this.TI = this.TMR = this.TB5;
    this.SystemTimeUpdateRoutine();
    this.DVP = 1;
    this.PhaseActivator(false);
    } else {
    this.TimeBaseChangeRoutine();
    this.TB5 = this.TI;
    this.ModeCode25[MC25_BeginTB5] = true;
    this.NISTAT[3] = false;
    this.NISTAT[10] = false;
    this.NISTAT[11] = false;
    this.NISTAT[12] = true;
    this.NISTAT[14] = true;
    this.DVIH[INT6_SIIEnginesCutoff] = true;
    this.DVIH[INT4_SIVBEngineOutB] = true;
    this.DPM[DIN19_SIIEnginesOut] = true;
    this.DPM[DIN5_SIVBEngineOutA] = true;
    }
  }
  StartTimebase7() {
    this.LVDC_Timebase = 7;
    this.NISTAT[17] = false;
    this.NISTAT[3] = false;
    this.NISTAT[10] = false;
    this.NISTAT[11] = false;
    this.NISTAT[12] = true;
    this.NISTAT[14] = true;
    this.TimeBaseChangeRoutine();
    this.TB7 = this.TI;
    this.GATE = false;
    this.GATE5 = false;
    this.Tt_T = 1000;
    this.HSL = false;
    this.S4B_REIGN = false;
    this.DT_N = this.DT_N5;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    this.MSLIM1 = 0.024 * RAD;
    this.MSLIM2 = 0.016 * RAD;
    this.ModeCode26[MC26_TB7_Started] = true;
    this.v.TLIEnded();
  }
  PhaseIIandIVControl(entry) {
    switch (entry) {
    case 1:
    this.OrbitNavigation();
    this.AcquisitionGainLoss();
    this.DLTTL[6] = this.TAS + 8.0;
    break;
    case 2:
    this.DiscreteProcessor();
    this.NavigationExtrapolation();
    this.OrbitGuidance();
    this.MinorLoopSupport();
    this.DLTTL[7] = this.TMM + 1.0;
    break;
    case 3:
    this.TimeToGoToRestartAndBetaTest();
    this.DLTTL[8] = this.TMM + 1.0;
    break;
    }
  }
  OrbitNavigation() {
    this.RTEMP1 = add(add(this.PosS, mulS(this.DotS, 4.0)), mulS(this.ddotS, 8.0));
    this.VTEMP1 = add(this.DotS, mulS(this.ddotS, 4.0));
    this.ATEMP1 = this.OrbitalNavigationAcceleration(this.RTEMP1, this.VTEMP1, this.CurrentAttitude);
    this.RPT = add(add(this.PosS, mulS(this.DotS, 8.0)), mulS(this.ATEMP1, 32.0));
    this.VPT = add(this.VTEMP1, mulS(this.ATEMP1, 8.0));
    this.MidPointAttitude = add(this.CurrentAttitude, mulS(mulS(this.DChi_apo, this.MLR), 4.0));
    this.APT = this.OrbitalNavigationAcceleration(this.RPT, this.VPT, this.MidPointAttitude);
    this.DRT = add(mulS(this.DotS, 8.0), mulS(mulS((add(this.ddotS, mulS(this.ATEMP1, 2.0))), 32.0), 1 / (3.0)));
    this.PosS = add(this.PosS, this.DRT);
    this.DVT = mulS(mulS((add(add(this.ddotS, mulS(this.ATEMP1, 4.0)), this.APT)), 4.0), 1 / (3.0));
    this.DotS = add(this.DotS, this.DVT);
    this.ddotS = this.OrbitalNavigationAcceleration(this.PosS, this.DotS, this.CurrentAttitude);
    this.TAS = this.TAS + 8.0;
    this.R = len(this.PosS);
    this.V = len(this.DotS);
    this.CG = len(this.ddotS);
  }
  AcquisitionGainLoss() {
    this.theta_R = this.omega_E * this.TAS;
    this.MGA = M3(Math.cos(this.theta_R), 0, Math.sin(this.theta_R), 0, 1, 0, -Math.sin(this.theta_R), 0, Math.cos(this.theta_R));
    this.MSA = mul(this.MX_A, this.MGA);
    this.PosA = mul(this.MSA, this.PosS);
    let acquisition = false;
    for (let i = 0; i < 11; i++) {
    this.d_A = dot(this.PosA, this.C_A[i]) - this.R_STA;
    if (this.d_A >= 0) {
    acquisition = true;
    }
    }
    if (acquisition) {
    if (this.TBA <= this.TBL) {
    this.DVASW = this.DVASW | MSKSSACQU;
    this.SwitchSelectorProcessor(0);
    this.TBA = this.TMM;
    }
    } else {
    if (this.TBL <= this.TBA) {
    this.TBL = this.TMM;
    }
    }
  }
  NavigationExtrapolation() {
    this.T_SON = this.TMM - this.TAS;
    this.R_OG = add(this.PosS, mulS(this.DotS, this.T_SON));
  }
  SteeringMisalignmentCorrection() {
    if (this.DFSMC === false) {
    this.DFSMC = true;
    return;
    }
    this.SMCY = this.SMCY + this.SMCG * ((this.ddotM_act[2] + this.ddotM_act[0] * Math.tan(this.DVCA[0] - this.SMCY)) / (this.ddotM_act[0] - this.ddotM_act[2] * Math.tan(this.DVCA[0] - this.SMCY))) * this.dt_c;
    this.SMCZ = this.SMCZ + this.SMCG * ((Math.sin(this.DVCA[1] - this.SMCZ) - this.ddotM_act[1] * this.MF[0]) / (Math.cos(this.DVCA[1] - this.SMCZ))) * this.dt_c;
    this.DFSMC = true;
  }
  ChiComputations(entry) {
    let VT = [0, 0, 0];
    VT = tmv(this.MX_G, V3(this.cos_chi_Yit * this.cos_chi_Zit, this.sin_chi_Zit, -this.sin_chi_Yit * this.cos_chi_Zit));
    this.X_S1 = VT[0];
    this.X_S2 = VT[1];
    this.X_S3 = VT[2];
    this.X_Zi = Math.asin(this.X_S2) + this.SMCZ;
    if (this.X_Zi < 0) {
    this.X_Zi += PI2;
    }
    this.X_Yi = Math.atan2(-this.X_S3, this.X_S1) + this.SMCY;
    if (this.X_Yi < 0) {
    this.X_Yi += PI2;
    }
    this.CommandedAttitude[1] = this.X_Yi;
    this.CommandedAttitude[2] = this.X_Zi;
    if (this.CommandedAttitude[2] < -45 * RAD && this.CommandedAttitude[2] >= -180 * RAD) {
    this.CommandedAttitude[2] = -45 * RAD;
    this.DFSMC = false;
    }
    if (this.CommandedAttitude[2] > 45 * RAD && this.CommandedAttitude[2] <= 180 * RAD) {
    this.CommandedAttitude[2] = 45 * RAD;
    this.DFSMC = false;
    }
  }
  OrbitGuidance() {
    if (this.DVP === 1 || this.DVP === 3) {
    this.R_OG = [...this.PosS];
    }
    if (this.LVDC_Timebase === 5) {
    if (this.TimeCheck(this.TI5F3) && this.ModeCode27[MC27_InhibitManeuver3] && this.OGStatusWord[2] === false) {
    let dttemp = 85.0 * 3600.0;
    this.TI5F3 += dttemp;
    this.TI5F4 += dttemp;
    this.TI5F5 += dttemp;
    }
    if (this.TimeCheck(this.TI5F5) && this.ModeCode27[MC27_InhibitManeuver5] === false && this.OGStatusWord[4] === false) {
    this.AttitudeManeuverState = -1;
    this.alpha_1 = PI;
    this.alpha_2 = 0.0;
    this.CommandedAttitude[0] = PI;
    this.OGStatusWord[4] = true;
    } else if (this.TimeCheck(this.TI5F4) && this.ModeCode27[MC27_InhibitManeuver4] === false && this.OGStatusWord[3] === false) {
    this.AttitudeManeuverState = -1;
    this.alpha_1 = 0.0;
    this.alpha_2 = 0.0;
    this.CommandedAttitude[0] = 0.0;
    this.OGStatusWord[3] = true;
    } else if (this.TimeCheck(this.TI5F3) && this.ModeCode27[MC27_InhibitManeuver3] === false && this.OGStatusWord[2] === false) {
    this.AttitudeManeuverState = -2;
    this.CommandedAttitude[0] = this.XLunarAttitude[0];
    this.alpha_1 = this.XLunarAttitude[1];
    this.alpha_2 = this.XLunarAttitude[2];
    this.OGStatusWord[2] = true;
    }
    } else if (this.LVDC_Timebase === 7) {
    if (this.LVDC_TB_ETime > this.T7M11 && this.ModeCode27[MC27_InhibitManeuver11] === false && this.OGStatusWord[10] === false && this.EPTINDX === 99) {
    this.EventsProcessor(2);
    this.OGStatusWord[10] = true;
    } else if (this.LVDC_TB_ETime > this.T7M10 && this.ModeCode27[MC27_InhibitManeuver10] === false && this.OGStatusWord[9] === false && this.EPTINDX === 96) {
    this.EventsProcessor(2);
    this.OGStatusWord[9] = true;
    }
    }
    if (this.AttitudeManeuverState !== 2) {
    switch (this.AttitudeManeuverState) {
    case -2:
    this.ModeCode27[MC27_InertialHoldInProgress] = true;
    this.ModeCode27[MC27_TrackLocalHoriz] = false;
    this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC] = false;
    this.ModeCode27[MC27_AttHoldWrtInertialContRetFromSC] = false;
    this.Pos4 = mul(this.MX_G, this.R_OG);
    this.R4 = Math.sqrt(this.Pos4[0] * this.Pos4[0] + this.Pos4[2] * this.Pos4[2]);
    this.sin_chi_Yit = (this.Pos4[0] * Math.cos(this.alpha_1) + this.Pos4[2] * Math.sin(this.alpha_1)) / (-this.R4);
    this.cos_chi_Yit = (this.Pos4[2] * Math.cos(this.alpha_1) - this.Pos4[0] * Math.sin(this.alpha_1)) / (-this.R4);
    this.sin_chi_Zit = Math.sin(this.alpha_2);
    this.cos_chi_Zit = Math.cos(this.alpha_2);
    this.ChiComputations(1);
    break;
    case -1:
    this.ModeCode27[MC27_InertialHoldInProgress] = false;
    this.ModeCode27[MC27_TrackLocalHoriz] = true;
    this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC] = false;
    this.ModeCode27[MC27_AttHoldWrtInertialContRetFromSC] = false;
    break;
    case 0:
    this.CommandedAttitude = [...this.CurrentAttitude];
    this.ModeCode27[MC27_InertialHoldInProgress] = true;
    this.ModeCode27[MC27_TrackLocalHoriz] = false;
    this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC] = false;
    this.ModeCode27[MC27_AttHoldWrtInertialContRetFromSC] = false;
    break;
    case 1:
    this.ModeCode27[MC27_InertialHoldInProgress] = true;
    this.ModeCode27[MC27_TrackLocalHoriz] = false;
    this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC] = false;
    this.ModeCode27[MC27_AttHoldWrtInertialContRetFromSC] = false;
    break;
    }
    this.AttitudeManeuverState = 2;
    }
    if (this.ModeCode27[MC27_SCInControl] === false) {
    if (this.ModeCode27[MC27_TrackLocalHoriz] || this.ModeCode27[MC27_AttHoldWrtLocalContRetFromSC]) {
    this.Pos4 = mul(this.MX_G, this.R_OG);
    this.R4 = Math.sqrt(this.Pos4[0] * this.Pos4[0] + this.Pos4[2] * this.Pos4[2]);
    this.sin_chi_Yit = (this.Pos4[0] * Math.cos(this.alpha_1) + this.Pos4[2] * Math.sin(this.alpha_1)) / (-this.R4);
    this.cos_chi_Yit = (this.Pos4[2] * Math.cos(this.alpha_1) - this.Pos4[0] * Math.sin(this.alpha_1)) / (-this.R4);
    this.sin_chi_Zit = Math.sin(this.alpha_2);
    this.cos_chi_Zit = Math.cos(this.alpha_2);
    this.ChiComputations(1);
    return;
    }
    }
  }
  LinInter(x0, x1, y0, y1, x) {
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  TimebaseUpdate(dt) {
    if (this.LVDC_Timebase === 5 || this.LVDC_Timebase === 7 || this.LVDC_Timebase === 8) {
    this.VGBIA = dt;
    this.DFTUP = true;
    return true;
    }
    return false;
  }
  GeneralizedSwitchSelector(stage, channel) {
    if (this.LVDC_Timebase === 5 || (this.LVDC_Timebase === 6 && this.LVDC_TB_ETime < 570.0) || this.LVDC_Timebase === 7 || this.LVDC_Timebase === 8) {
    if (stage >= 0 && stage < 4) {
    if (channel > 0 && channel < 113) {
    this.SSTABLE[this.KSSINDXGSS].time = 0.0;
    this.SSTABLE[this.KSSINDXGSS].stage = stage;
    this.SSTABLE[this.KSSINDXGSS].channel = channel;
    this.DVASW = this.DVASW | MSKSSGNSS;
    this.SwitchSelectorProcessor(0);
    return true;
    }
    }
    }
    return false;
  }
  RestartManeuverEnable() {
    if (this.LVDC_Timebase === 5) {
    this.ModeCode27[MC27_TDE_Enable] = false;
    return true;
    }
    return false;
  }
  TDEEnable() {
    if (this.LVDC_Timebase === 5 && this.LVDC_TB_ETime > 100.0) {
    this.ModeCode27[MC27_TDE_Enable] = true;
    this.ModeCode27[MC27_InhibitManeuver3] = false;
    this.ModeCode27[MC27_InhibitManeuver4] = false;
    return true;
    }
    return false;
  }
  RemoveInhibitManeuver4() {
    if (this.LVDC_Timebase === 5) {
    this.ModeCode27[MC27_InhibitManeuver4] = false;
    return true;
    }
    return false;
  }
  InhibitSeparationManeuver() {
    if (this.LVDC_Timebase === 5 || this.LVDC_Timebase === 7) {
    this.ModeCode27[MC27_InhibitManeuver10] = true;
    return true;
    }
    return false;
  }
  UpdateSeparationManeuver(dt) {
    if (this.LVDC_Timebase === 5 || this.LVDC_Timebase === 7) {
    this.ModeCode27[MC27_InhibitManeuver10] = false;
    this.T7M10 += dt * 60.0;
    return true;
    }
    return false;
  }
  EvasiveManeuverEnable() {
    if (this.LVDC_Timebase === 7 && this.LVDC_TB_ETime > 3600.0) {
    if (this.ModeCode27[MC27_InhibitManeuver13] === false) {
    this.CommandedAttitude[2] = PI2 - this.CommandedAttitude[2];
    this.ModeCode27[MC27_InhibitManeuver13] = true;
    return true;
    }
    }
    return false;
  }
  TimeBase8Enable() {
    if (this.LVDC_Timebase === 7) {
    if (this.SSTTBPTR[7] !== 0) {
    this.ModeCode27[MC27_TB8EnableDCSCmdEnable] = true;
    return true;
    }
    }
    return false;
  }
  SIVBIULunarImpact(tig, dt, pitch, yaw) {
    if (this.LVDC_Timebase === 8) {
    if (tig > this.LVDC_TB_ETime + 10.0) {
    if (!this.ImpactBurnInProgress) {
    this.AttitudeManeuverState = -1;
    this.alpha_1 = pitch;
    this.alpha_2 = yaw;
    this.T_ImpactBurn = tig;
    this.dT_ImpactBurn = dt;
    this.ImpactBurnEnabled = true;
    return true;
    }
    }
    }
    return false;
  }
  ExecuteCommManeuver() {
    if (this.LVDC_Timebase === 8) {
    if (!this.ImpactBurnInProgress) {
    this.AttitudeManeuverState = -1;
    this.alpha_1 = this.XLunarCommAttitude[1];
    this.alpha_2 = this.XLunarCommAttitude[2];
    this.CommandedAttitude[0] = this.XLunarCommAttitude[0];
    this.ImpactBurnEnabled = false;
    return true;
    }
    }
    return false;
  }
  DiscreteOutputTest(bit, on) {
    if (bit >= 0 && bit <= 12) {
    this.v.SetOutputRegisterBit(bit, on);
    return true;
    }
    return false;
  }
  NavigationUpdate(DCSRVEC, DCSVVEC, DCSNUPTIM) {
    if ((this.LVDC_Timebase === 5 || this.LVDC_Timebase === 7) && this.poweredflight === false && DCSNUPTIM > this.TMM + 10.0) {
    this.NUPTIM = DCSNUPTIM;
    this.Pos_Nav = [...DCSRVEC];
    this.Vel_Nav = [...DCSVVEC];
    this.ModeCode27[MC27_DCSNavigationUpdateAccepted] = true;
    this.T2STAT[4] = true;
    this.DLTTL[4] = this.NUPTIM;
    this.Timer2Interrupt(true);
    return true;
    }
    return false;
  }
  TLITargetingUpdate(T_RP, C_3, Inclination, theta_N, e, alpha_D, f) {
    if (this.LVDC_Timebase === 5 && T_RP > this.LVDC_TB_ETime + 10.0) {
    this.TU = true;
    this.TU10 = false;
    this.T_RP = T_RP;
    this.C_3 = C_3;
    this.Inclination = Inclination;
    this.theta_N = theta_N;
    this.e = e;
    this.alpha_D = alpha_D;
    this.f = f;
    return true;
    }
    return false;
  }
  GravitationSubroutine(Rvec, J2only) {
    let GTEMP = [0, 0, 0];
    let P_34;
    let S_34;
    this.Y_u = -(Rvec[0] * this.MX_A[1][0] + Rvec[1] * this.MX_A[1][1] + Rvec[2] * this.MX_A[1][2]);
    let rtemp = len(Rvec);
    let AoverR = this.a / rtemp;
    let YoverR = this.Y_u / rtemp;
    if (J2only) {
    S_34 = 0.0;
    P_34 = 0.0;
    } else {
    S_34 = this.H * Math.pow(AoverR, 3) * (YoverR) * (3.0 - 7.0 * Math.pow(YoverR, 2)) + this.D / 7.0 * Math.pow(AoverR, 4) * (3.0 - 42.0 * Math.pow(YoverR, 2) + 63.0 * Math.pow(YoverR, 4));
    P_34 = this.H / 5.0 * (AoverR) * (15.0 * Math.pow(YoverR, 2) - 3.0) + this.D / 7.0 * Math.pow(AoverR, 2) * YoverR * (12.0 - 28.0 * Math.pow(YoverR, 2));
    }
    this.S = (-this.mu / Math.pow(rtemp, 3)) * (1.0 + this.J * Math.pow(AoverR, 2) * (1.0 - 5.0 * Math.pow(YoverR, 2)) + S_34);
    this.P = (-this.mu / Math.pow(rtemp, 2)) * Math.pow(AoverR, 2) * (2.0 * this.J * (YoverR) + P_34);
    GTEMP[0] = Rvec[0] * this.S - this.MX_A[1][0] * this.P;
    GTEMP[1] = Rvec[1] * this.S - this.MX_A[1][1] * this.P;
    GTEMP[2] = Rvec[2] * this.S - this.MX_A[1][2] * this.P;
    return GTEMP;
  }
  DragSubroutine(Rvec, Vvec, Att) {
    if (len(this.W_ES) === 0.0) {
    this.W_ES = mulS(mulS(V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2]), -1), this.omega_E);
    }
    this.h = len(Rvec) - this.a;
    if (this.h > this.h_2) {
    this.rho = 0.0;
    } else if (this.h < this.h_1) {
    this.rho = this.rho_c;
    } else {
    this.rho = this.Rho[0] + this.Rho[1] * this.h + this.Rho[2] * Math.pow(this.h, 2) + this.Rho[3] * Math.pow(this.h, 3) + this.Rho[4] * Math.pow(this.h, 4) + this.Rho[5] * Math.pow(this.h, 5);
    }
    this.V_R = sub(Vvec, cross(this.W_ES, Rvec));
    this.v_R = len(this.V_R);
    this.cos_alpha = 1.0 / this.v_R * (this.V_R[0] * Math.cos(Att[1]) * Math.cos(Att[2]) + this.V_R[1] * Math.sin(Att[2]) - this.V_R[2] * Math.sin(Att[1]) * Math.cos(Att[2]));
    this.drag_area = this.Drag_Area[0] + this.Drag_Area[1] * this.cos_alpha + this.Drag_Area[2] * Math.pow(this.cos_alpha, 2) + this.Drag_Area[3] * Math.pow(this.cos_alpha, 3) + this.Drag_Area[4] * Math.pow(this.cos_alpha, 4);
    let A_DS = mulS(mulS(mulS(mulS(mulS(mulS(this.V_R, -1), this.rho), this.drag_area), this.K_D), this.v_R), 0.05);
    return A_DS;
  }
  VentSubroutine(Att) {
    if (this.LVDC_Timebase !== 5) {
    return V3(0, 0, 0);
    }
    for (this.i = 0; this.i < 6; this.i++) {
    if (this.LVDC_TB_ETime < this.VTIM[this.i])
    break;
    }
    let A_V = mulS(V3(Math.cos(Att[1]) * Math.cos(Att[2]), Math.sin(Att[2]), -Math.sin(Att[1]) * Math.cos(Att[2])), this.VENTA[this.i]);
    return A_V;
  }
  OrbitalNavigationAcceleration(Rvec, Vvec, Att) {
    return add(add(this.GravitationSubroutine(Rvec, false), this.DragSubroutine(Rvec, Vvec, Att)), this.VentSubroutine(Att));
  }
  TimeCheck(t_event) {
    if (t_event < 0) {
    if (this.TMM >= Math.abs(t_event)) {
    return true;
    }
    } else {
    if (this.DVTRR >= t_event) {
    return true;
    }
    }
    return false;
  }
  Init() {
    if (this.Initialized === true) {
    return;
    }
    this.C_3 = -60731530.2;
    this.Direct_Ascent = false;
    this.GATE = false;
    this.GATE0 = false;
    this.GATE1 = false;
    this.GATE2 = false;
    this.GATE5 = false;
    this.TB1 = this.TB2 = this.TB3 = this.TB4 = this.TB4a = this.TB5 = this.TB6 = this.TB7 = this.TB8 = 100000;
    this.TU = false;
    this.TU10 = false;
    this.UP = 0;
    this.alpha_D_op = true;
    this.i_op = true;
    this.theta_N_op = true;
    this.TerminalConditions = true;
    this.ImpactBurnEnabled = false;
    this.ImpactBurnInProgress = false;
    this.B_11 = -1.2;
    this.B_12 = 67.2;
    this.B_21 = -0.77;
    this.B_22 = 50.9;
    this.Drag_Area[0] = 11.079923;
    this.Drag_Area[1] = 0.17954281;
    this.Drag_Area[2] = -2.1771971;
    this.Drag_Area[3] = -0.28074902;
    this.Drag_Area[4] = -5.8764139;
    this.VTIM[0] = 700.0;
    this.VTIM[1] = 2300.0;
    this.VTIM[2] = 3800.0;
    this.VTIM[3] = 7800.0;
    this.VTIM[4] = 10800.0;
    this.VTIM[5] = 14300.0;
    this.VENTA[0] = 0.00117;
    this.VENTA[1] = 0.000778;
    this.VENTA[2] = 0.000605;
    this.VENTA[3] = 0.00047;
    this.VENTA[4] = 0.00035;
    this.VENTA[5] = 0.000361;
    this.VENTA[6] = 0.000325;
    this.Fx[1][0] = 0.104707442e1;
    this.Fx[1][1] = -0.147669484;
    this.Fx[1][2] = 0.824109168e-2;
    this.Fx[1][3] = -0.403816898e-3;
    this.Fx[1][4] = 0.338751980e-5;
    this.Fx[2][0] = -0.687116080e1;
    this.Fx[2][1] = 0.664009046;
    this.Fx[2][2] = -0.231195092e-1;
    this.Fx[2][3] = 0.137310354e-3;
    this.Fx[2][4] = -0.124330390e-6;
    this.Fx[3][0] = -0.663318417e1;
    this.Fx[3][1] = 0.810101295;
    this.Fx[3][2] = -0.299134054e-1;
    this.Fx[3][3] = 0.239665250e-3;
    this.Fx[3][4] = -0.635979551e-6;
    this.Fx[4][0] = 0.425287982e2;
    this.Fx[4][1] = -0.125455452e1;
    this.Fx[4][2] = 0.237693395e-2;
    this.Fx[4][3] = 0.163508094e-4;
    this.Fx[4][4] = -0.587090259e-7;
    this.t_1 = 13;
    this.t_2 = 6;
    this.t_3 = 60;
    this.t_3i = 0;
    this.t_4 = 38;
    this.t_5 = 66;
    this.T_ar = 160.0;
    this.T_S1 = 33.6;
    this.T_S2 = 68.6;
    this.T_S3 = 95.6;
    this.T_EO1 = 0;
    this.T_EO2 = 0;
    this.dT_F = 0;
    this.dt_LET = 35.1;
    this.t_TB8Start = 3600.0;
    this.Ct = 0;
    this.Ct_o = 10;
    this.Cf = 0.087996;
    this.fx[0] = 32.55754;
    this.fx[1] = -15.84615;
    this.fx[2] = 11.64780;
    this.fx[3] = 9.890970;
    this.fx[4] = -5.111430;
    this.fx[5] = 0;
    this.fx[6] = 0;
    this.gx[0] = 123.1935;
    this.gx[1] = -55.06485;
    this.gx[2] = -35.26208;
    this.gx[3] = 26.01324;
    this.gx[4] = -1.47591;
    this.gx[5] = 0;
    this.gx[6] = 0;
    this.hx[0][0] = 72.0;
    this.hx[0][1] = 0.0;
    this.hx[0][2] = 0.0;
    this.hx[0][3] = 0.0;
    this.hx[0][4] = 0.0;
    this.hx[1][0] = 72.0;
    this.hx[1][1] = 0.0;
    this.hx[1][2] = 0.0;
    this.hx[1][3] = 0.0;
    this.hx[1][4] = 0.0;
    this.hx[2][0] = 72.0;
    this.hx[2][1] = 0.0;
    this.hx[2][2] = 0.0;
    this.hx[2][3] = 0.0;
    this.hx[2][4] = 0.0;
    this.Rho[0] = 0.179142e-6;
    this.Rho[1] = -0.37213949e-11;
    this.Rho[2] = 0.31057886e-16;
    this.Rho[3] = -0.12962178e-21;
    this.Rho[4] = 0.2698641e-27;
    this.Rho[5] = -0.2238826e-33;
    this.TABLE15[0].alphaS_TS = 14.2691472;
    this.TABLE15[0].beta = 61.89975;
    this.TABLE15[0].f = 14.26968;
    this.TABLE15[0].R_N = 6575100;
    this.TABLE15[0].T_ST = 15000.0;
    this.TABLE15[0].target[0].cos_sigma = 9.958662e-1;
    this.TABLE15[0].target[1].cos_sigma = 9.958662e-1;
    this.TABLE15[0].target[0].C_3 = -1.418676e6;
    this.TABLE15[0].target[1].C_3 = -1.418676e6;
    this.TABLE15[0].target[0].DEC = -26.646912;
    this.TABLE15[0].target[1].DEC = -26.646912;
    this.TABLE15[0].target[0].e_N = 0.9765500;
    this.TABLE15[0].target[1].e_N = 0.9765500;
    this.TABLE15[0].target[0].RAS = -114.382494;
    this.TABLE15[0].target[1].RAS = -114.382494;
    this.TABLE15[0].target[0].t_D = 0.0;
    this.TABLE15[0].target[1].t_D = 1000.0;
    this.TABLE15[0].T2IR = 10.0;
    this.TABLE15[1].T2IR = 10.0;
    this.TABLE15[0].T3PR = 310.8243;
    this.TABLE15[1].T3PR = 308.6854;
    this.TABLE15[0].TAU3R = 684.5038;
    this.TABLE15[1].TAU3R = 682.1127;
    this.TABLE15[0].dV_BR = 3.7;
    this.TABLE15[1].dV_BR = 3.7;
    this.TABLE15[0].target[0].alpha_D = 49.0;
    this.MRS = false;
    this.dotM_1 = 1221.1489;
    this.dotM_2 = 950.4154;
    this.dotM_2R = 215.2241;
    this.dotM_3 = 208.7674;
    this.dotM_3R = 215.2241;
    this.ROT = false;
    this.ROTR = true;
    this.dV_B = 1.7;
    this.dV_BR = 3.7;
    this.MSLIM1 = 0.06 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    this.MSK6 = this.MSK16 = 15.3 * RAD;
    this.MSK5 = 0.48 * RAD;
    this.rho = 0;
    this.rho_c = 0.5e-7;
    this.ROV = 1.5;
    this.ROVs = 1.5;
    this.ROVR = -0.4;
    this.PHI = 28.6082888 * RAD;
    this.PHIP = 28.6082888 * RAD;
    this.R_L = 6373418.5;
    this.KSCLNG = -80.6041140 * RAD;
    this.R_N = 6575100;
    this.SMCG = 0.05;
    this.TS4BS = 13.5;
    this.T_c = 8;
    this.T_1 = 286.2;
    this.T_2 = 53.5;
    this.T_2R = 10.0;
    this.T_3 = 0;
    this.T_1c = this.T_1 + this.T_2 + this.T_c;
    this.T_4N = 135.6;
    this.Tt_3 = this.T_4N;
    this.Tt_3R = 315.0;
    this.Tt_T = this.T_1c + this.Tt_3;
    this.t_B1 = 4;
    this.t_B2 = 0;
    this.t_B3 = 0;
    this.t_B4 = 0;
    this.t_D = 0;
    this.t_D0 = 0.0;
    this.t_D1 = 0.0;
    this.t_D2 = 10984.2;
    this.t_D3 = 16503.1;
    this.t_DS0 = 0.0;
    this.t_DS1 = 10984.2;
    this.t_DS2 = 16503.1;
    this.t_DS3 = 0.0;
    this.theta_EO = 0.0;
    this.T_ImpactBurn = 0;
    this.dT_ImpactBurn = 0;
    this.T_LO = 0.0;
    this.t_SD1 = 10984.2;
    this.t_SD2 = 5518.9;
    this.t_SD3 = 1233.6;
    this.dt_g = 1.0;
    this.dT_LIM = 90;
    this.V_ex1 = 4153.941218;
    this.V_ex2 = 4221.827032;
    this.V_ex2R = 4221.827032;
    this.V_ex3 = 4184.41823;
    this.V_ex3R = 4184.41823;
    this.V_S2T = 7007.18;
    this.V_TC = 300;
    this.eps_1 = 0;
    this.eps_1R = 500.0;
    this.eps_2 = 32;
    this.eps_2R = 30.0;
    this.eps_3 = 10000;
    this.eps_3R = 30.0;
    this.eps_4 = 3;
    this.eps_4R = 3.59;
    this.mu = 398603200000000;
    this.tau2 = 308.95;
    this.tau2N = 721;
    this.tau3 = 709.7853;
    this.tau3R = this.tau3 - this.T_4N;
    this.tau3N = this.tau3;
    this.omega_E = this.TVRATE = 2.32115e-5 * PI;
    this.alpha_1 = 0;
    this.alpha_2 = 0;
    this.K_D = 0.131764e-3;
    this.K_P1 = 0.0;
    this.K_P2 = 0;
    this.K_Y1 = 0;
    this.K_Y2 = 0;
    this.K_T3 = -.274;
    this.K_pc = 75.0;
    this.first_op = true;
    this.T_RP = 0;
    this.T_ST = 0;
    this.alpha_TS = 0;
    this.beta = 0;
    this.ART = 0;
    this.a = 6.373338e6;
    this.J = 1.62345e-3;
    this.D = 0.7875e-5;
    this.H = 0.575e-5;
    this.poweredflight = false;
    this.HSL = false;
    this.BOOST = false;
    this.S4B_IGN = false;
    this.S4B_REIGN = false;
    this.S2_IGNITION = false;
    this.S2_BURNOUT = false;
    this.tau1 = 1.0;
    this.Fm = 0;
    this.Inclination = 0;
    this.theta_N = 0;
    this.cos_sigma = 0.0;
    this.Azo = 72.0;
    this.Azs = 36.0;
    this.CommandedAttitude = V3(0, 0, 0);
    this.PCommandedAttitude = V3(0, 0, 0);
    this.CurrentAttitude = V3(0, 0, 0);
    this.F = 0;
    this.K_Y = 0;
    this.K_P = 0;
    this.D_P = 0;
    this.D_Y = 0;
    this.P_1 = 0;
    this.P_2 = 0;
    this.P_3 = 0;
    this.P_12 = 0;
    this.L_1 = 0;
    this.L_2 = 0;
    this.L_3 = 0;
    this.dL_3 = 0;
    this.Lt_3 = 0;
    this.L_12 = 0;
    this.L_P = 0;
    this.L_Y = 0;
    this.Lt_Y = 0;
    this.J_1 = 0;
    this.J_2 = 0;
    this.J_3 = 0;
    this.J_12 = 0;
    this.Jt_3 = 0;
    this.J_Y = 0;
    this.J_P = 0;
    this.S_1 = 0;
    this.S_2 = 0;
    this.S_3 = 0;
    this.S_12 = 0;
    this.S_P = 0;
    this.S_Y = 0;
    this.U_1 = 0;
    this.U_2 = 0;
    this.U_3 = 0;
    this.U_12 = 0;
    this.Q_1 = 0;
    this.Q_2 = 0;
    this.Q_3 = 0;
    this.Q_12 = 0;
    this.Q_Y = 0;
    this.Q_P = 0;
    this.d2 = 0;
    this.f = 0;
    this.e = 0;
    this.e_N = 0;
    this.C_2 = 0;
    this.C_4 = 0;
    this.p = 0;
    this.K_1 = 0;
    this.K_2 = 0;
    this.K_3 = 0;
    this.K_4 = 0;
    this.K_5 = 0;
    this.R = 0;
    this.R_T = 6563366.0;
    this.V = 0;
    this.V_T = 7793.0429;
    this.V_i = 0;
    this.V_0 = 0;
    this.V_1 = 0;
    this.V_2 = 0;
    this.gamma_T = 0;
    this.MX_A = M3(0, 0, 0, 0, 0, 0, 0, 0, 0);
    this.MX_B = M3(0, 0, 0, 0, 0, 0, 0, 0, 0);
    this.MX_G = M3(0, 0, 0, 0, 0, 0, 0, 0, 0);
    this.MX_K = M3(0, 0, 0, 0, 0, 0, 0, 0, 0);
    this.MX_phi_T = M3(0, 0, 0, 0, 0, 0, 0, 0, 0);
    this.phi_T = 0;
    this.Pos4 = V3(0, 0, 0);
    this.PosS = V3(0, 0, 0);
    this.DotS = V3(0, 0, 0);
    this.DotM_act = V3(0, 0, 0);
    this.ddotG_act = V3(0, 0, 0);
    this.DotG_act = V3(0, 0, 0);
    this.DotM_last = V3(0, 0, 0);
    this.ddotG_last = V3(0, 0, 0);
    this.DotG_last = V3(0, 0, 0);
    this.alpha_D = 0;
    this.alpha_D_op = true;
    this.G_T = -9.255;
    this.xi_T = 0;
    this.PosXEZ = V3(0, 0, 0);
    this.DotXEZ = V3(0, 0, 0);
    this.deta = 0;
    this.dxi = 0;
    this.dT_3 = 0;
    this.dT_4 = 0;
    this.dTt_4 = 0;
    this.T_T = 0;
    this.X_1 = 0;
    this.X_2 = 0;
    this.h = 0;
    this.h_1 = 1.5e5;
    this.h_2 = 3.0e5;
    this.tchi_y = 0;
    this.tchi_p = 0;
    this.dot_zeta_T = 0;
    this.dot_xi_T = 0;
    this.dot_eta_T = 0;
    this.ddot_zeta_GT = 0;
    this.ddot_xi_GT = 0;
    this.DDotXEZ_G = V3(0, 0, 0);
    this.dot_dxit = 0;
    this.dot_detat = 0;
    this.dot_dzetat = 0;
    this.dot_dxi = 0;
    this.dot_deta = 0;
    this.dot_dzeta = 0;
    this.Xtt_y = 0;
    this.Xtt_p = 0;
    this.X_S1 = 0;
    this.X_S2 = 0;
    this.X_S3 = 0;
    this.sin_gam = 0;
    this.cos_gam = 0;
    this.dot_phi_1 = 0;
    this.dot_phi_T = 0;
    this.dtt_1 = 0;
    this.dtt_2 = 0;
    this.a_1 = 0;
    this.a_2 = 0;
    this.T_GO = 0;
    this.T_CO = 0;
    this.dV = 0;
    this.t_21 = 0;
    this.TAS = 0;
    this.t_clock = 0;
    this.DT_N = 1.0;
    this.DT_N1 = 0.77;
    this.DT_N2 = 0.75;
    this.DT_N3 = 1.7;
    this.DT_N4 = 1.3;
    this.DT_N5 = 0.98;
    this.DT_N6 = 1.0;
    this.MLR = 25.0;
    this.AttitudeManeuverState = 2;
    this.MIR = 0.04;
    this.MOR = 0.1;
    this.MLD = 0.1;
    this.XLunarSlingshotAttitude = V3(PI, PI, 0.0);
    this.XLunarCommAttitude = V3(PI, PI, 0);
    this.TI5F3 = 2.0 * 3600.0 + 42.0 * 60.0;
    this.TI5F4 = this.TI5F3 + 100.0 * 60.0;
    this.TI5F5 = 99999999.9;
    this.T7M10 = 900.0;
    this.T7M11 = 99999999.9;
    this.MFK[0] = 0.39254895;
    this.MFK[1] = -0.3135895;
    this.MFK[2] = 0.0;
    this.MFK[3] = 0.0;
    this.MFK[4] = 0.0;
    this.MFK[5] = 1.56507857;
    this.MFK[6] = -0.64403642;
    this.MFK[7] = 0.0;
    this.MFK[8] = 0.0;
    this.S4MFK[0] = 0.39254895;
    this.S4MFK[1] = -0.3135895;
    this.S4MFK[2] = 0.0;
    this.S4MFK[3] = 0.0;
    this.S4MFK[4] = 0.0;
    this.S4MFK[5] = 1.56507857;
    this.S4MFK[6] = -0.64403642;
    this.S4MFK[7] = 0.0;
    this.S4MFK[8] = 0.0;
    this.MF0 = 0.1521;
    this.MF1 = 0.1899;
    this.MF[0] = this.MF[1] = this.MF[2] = this.MF[3] = this.MF[4] = this.MFSArr[0] = this.MFSArr[1] = this.MFSArr[2] = this.MFSArr[3] = this.MFS = this.MF1;
    this.EPTABLE[0] = 1;
    this.EPTTIM[0] = 0.0;
    this.EPTABLE[1] = 0;
    this.EPTTIM[1] = 16.0;
    this.EPTABLE[2] = 0;
    this.EPTTIM[2] = 17.0;
    this.EPTABLE[3] = 0;
    this.EPTTIM[3] = 17.5;
    this.EPTABLE[4] = 0;
    this.EPTTIM[4] = 0.0;
    this.EPTABLE[5] = 5;
    this.EPTTIM[5] = 0.0;
    this.EPTABLE[6] = 6;
    this.EPTTIM[6] = 1.0;
    this.EPTABLE[7] = 0;
    this.EPTTIM[7] = 6.0;
    this.EPTABLE[8] = 8;
    this.EPTTIM[8] = 9.0;
    this.EPTABLE[9] = 9;
    this.EPTTIM[9] = 10.0;
    this.EPTABLE[10] = 0;
    this.EPTTIM[10] = 14.0;
    this.EPTABLE[11] = 11;
    this.EPTTIM[11] = 134.7;
    this.EPTABLE[12] = 0;
    this.EPTTIM[12] = 0.0;
    this.EPTABLE[13] = 12;
    this.EPTTIM[13] = 0.0;
    this.EPTABLE[14] = 0;
    this.EPTTIM[14] = 0.0;
    this.EPTABLE[15] = 0;
    this.EPTTIM[15] = 18.4;
    this.EPTABLE[16] = 0;
    this.EPTTIM[16] = 27.5;
    this.EPTABLE[17] = 0;
    this.EPTTIM[17] = 0.0;
    this.EPTABLE[18] = 16;
    this.EPTTIM[18] = 0.0;
    this.EPTABLE[19] = 17;
    this.EPTTIM[19] = 0.0;
    this.EPTABLE[20] = 18;
    this.EPTTIM[20] = 0.0;
    this.EPTABLE[21] = 19;
    this.EPTTIM[21] = 0.0;
    this.EPTABLE[22] = 20;
    this.EPTTIM[22] = 0.0;
    this.EPTABLE[23] = 21;
    this.EPTTIM[23] = 0.0;
    this.EPTABLE[24] = 22;
    this.EPTTIM[24] = 1.4;
    this.EPTABLE[25] = 23;
    this.EPTTIM[25] = 4.4;
    this.EPTABLE[26] = 24;
    this.EPTTIM[26] = 4.4;
    this.EPTABLE[27] = 25;
    this.EPTTIM[27] = 6.7;
    this.EPTABLE[28] = 26;
    this.EPTTIM[28] = 6.7;
    this.EPTABLE[29] = 27;
    this.EPTTIM[29] = 6.7;
    this.EPTABLE[30] = 28;
    this.EPTTIM[30] = 40.6;
    this.EPTABLE[31] = 29;
    this.EPTTIM[31] = 40.6;
    this.EPTABLE[32] = 30;
    this.EPTTIM[32] = 58.6;
    this.EPTABLE[33] = 31;
    this.EPTTIM[33] = 60.6;
    this.EPTABLE[34] = 32;
    this.EPTTIM[34] = 299.0;
    this.EPTABLE[35] = 33;
    this.EPTTIM[35] = 355.0;
    this.EPTABLE[36] = 34;
    this.EPTTIM[36] = 388.5;
    this.EPTABLE[37] = 0;
    this.EPTTIM[37] = 0.0;
    this.EPTABLE[38] = 35;
    this.EPTTIM[38] = 0.0;
    this.EPTABLE[39] = 36;
    this.EPTTIM[39] = 6.5;
    this.EPTABLE[40] = 37;
    this.EPTTIM[40] = 8.6;
    this.EPTABLE[41] = 38;
    this.EPTTIM[41] = 10.0;
    this.EPTABLE[42] = 39;
    this.EPTTIM[42] = 12.0;
    this.EPTABLE[43] = 40;
    this.EPTTIM[43] = 15.0;
    this.EPTABLE[44] = 0;
    this.EPTTIM[44] = 0.0;
    this.EPTABLE[55] = 51;
    this.EPTTIM[55] = 0.0;
    this.EPTABLE[56] = 52;
    this.EPTTIM[56] = 10.0;
    this.EPTABLE[57] = 53;
    this.EPTTIM[57] = 20.0;
    this.EPTABLE[58] = 54;
    this.EPTTIM[58] = 100.0;
    this.EPTABLE[59] = 0;
    this.EPTTIM[59] = 0.0;
    this.EPTABLE[71] = 66;
    this.EPTTIM[71] = 0.0;
    this.EPTABLE[72] = 67;
    this.EPTTIM[72] = 41.0;
    this.EPTABLE[73] = 68;
    this.EPTTIM[73] = 48.0;
    this.EPTABLE[74] = 69;
    this.EPTTIM[74] = 341.3;
    this.EPTABLE[75] = 70;
    this.EPTTIM[75] = 496.7;
    this.EPTABLE[76] = 71;
    this.EPTTIM[76] = 497.3;
    this.EPTABLE[77] = 72;
    this.EPTTIM[77] = 560.0;
    this.EPTABLE[78] = 73;
    this.EPTTIM[78] = 578.6;
    this.EPTABLE[79] = 74;
    this.EPTTIM[79] = 580.3;
    this.EPTABLE[80] = 75;
    this.EPTTIM[80] = 583.0;
    this.EPTABLE[81] = 76;
    this.EPTTIM[81] = 584.0;
    this.EPTABLE[82] = 77;
    this.EPTTIM[82] = 590.0;
    this.EPTABLE[83] = 0;
    this.EPTTIM[83] = 0.0;
    this.EPTABLE[93] = 87;
    this.EPTTIM[93] = 0.0;
    this.EPTABLE[94] = 88;
    this.EPTTIM[94] = 20.0;
    this.EPTABLE[95] = 89;
    this.EPTTIM[95] = 20.0;
    this.EPTABLE[96] = 0;
    this.EPTTIM[96] = 0.0;
    this.EPTABLE[97] = 90;
    this.EPTTIM[97] = 0.0;
    this.EPTABLE[98] = 91;
    this.EPTTIM[98] = 0.0;
    this.EPTABLE[99] = 0;
    this.EPTTIM[99] = 0.0;
    this.EPTABLE[100] = 92;
    this.EPTTIM[100] = 0.0;
    this.EPTABLE[101] = 0;
    this.EPTTIM[101] = 0.0;
    this.EPTABLE[107] = 100;
    this.EPTTIM[107] = 0.0;
    this.EPTABLE[108] = 101;
    this.EPTTIM[108] = 3705.0;
    this.EPTABLE[109] = 0;
    this.EPTTIM[109] = 0.0;
    this.EPTABLE[110] = 102;
    this.EPTTIM[110] = 0.0;
    this.EPTABLE[111] = 103;
    this.EPTTIM[111] = 11.5;
    this.EPTABLE[112] = 104;
    this.EPTTIM[112] = 13.3;
    this.EPTABLE[113] = 105;
    this.EPTTIM[113] = 15.0;
    this.EPTABLE[114] = 0;
    this.EPTTIM[114] = 0.0;
    this.ModeCode27[MC27_InhibitManeuver3] = true;
    this.ModeCode27[MC27_InhibitManeuver4] = true;
    this.ModeCode27[MC27_InhibitManeuver5] = true;
    this.KSSB1 = 0.018;
    this.KSSB2 = 0.026;
    this.KSSB3 = 0.017;
    this.KSSB5 = 0.0256;
    this.KSSB8 = 0.0108;
    this.KCSSK = 0.2;
    this.C_A[0] = V3(0.87981, -0.47532, -0.00134);
    this.C_A[1] = V3(0.81395, -0.53253, 0.23214);
    this.C_A[2] = V3(0.37533, -0.46339, 0.80275);
    this.C_A[3] = V3(0.39895, 0.13748, 0.90661);
    this.C_A[4] = V3(0.17931, -0.64631, 0.74171);
    this.C_A[5] = V3(-0.87993, 0.41883, -0.2243);
    this.C_A[6] = V3(-0.68462, -0.22874, -0.69208);
    this.C_A[7] = V3(-0.52869, 0.57948, -0.62023);
    this.C_A[8] = V3(0.17552, -0.37445, -0.91048);
    this.C_A[9] = V3(0.65891, -0.57586, -0.48396);
    this.C_A[10] = V3(0.84918, -0.46168, -0.25641);
    this.R_STA = 6374932.0;
    this.DTB6N = 5003.0;
    this.LVDC_Timebase = -1;
    this.LVDC_TB_ETime = 0;
    this.LVDC_Stop = 0;
    this.IGMCycle = 0;
    this.sinceLastCycle = 0;
    this.DVIH.fill(true);
    this.CountPIPA = false;
    this.SIICenterEngineCutoff = false;
    this.FixedAttitudeBurn = false;
    this.SIIOrbitInsertion = false;
    this.Initialized = true;
  }
  TimeStep(simdt) {
    if (this.Initialized === false) {
    return;
    }
    if (this.v.GetStage() < PRELAUNCH_STAGE) {
    return;
    }
    if (this.LVDC_Stop === 0) {
    this.RealTimeClock += simdt;
    if (this.LVDC_Timebase === -1) {
    if (this.ReadyToLaunch === false) {
    this.v.ZeroLVIMUCDUs();
    return;
    }
    if (!this.v.GetGuidanceReferenceRelease()) {
    return;
    } else {
    this.PhaseActivator(true);
    }
    }
    this.SystemTimeUpdateRoutine();
    this.InterruptProcessing();
    switch (this.LVDC_Timebase) {
    case 1:
    case 2:
    if (this.v.SpacecraftSeparationIndication()) {
    this.LVDC_Stop = true;
    }
    break;
    case 3:
    if (this.v.SpacecraftSeparationIndication()) {
    this.LVDC_Stop = true;
    }
    if (this.T_1 <= 0.0 && this.MRS === false) {
    if (this.SIIOrbitInsertion) {
    this.v.SwitchSelector(SWITCH_SELECTOR_SII, 15);
    } else {
    this.DVASW = this.DVASW | MSKSST3A;
    this.SwitchSelectorProcessor(0);
    }
    this.MRS = true;
    }
    break;
    case 4:
    if (this.v.SpacecraftSeparationIndication()) {
    this.LVDC_Stop = true;
    }
    break;
    case 5:
    break;
    case 6:
    if (this.poweredflight === false) {
    this.PhaseActivator(false);
    this.sinceLastCycle = (this.RealTimeClock - this.T_L) - this.TAS;
    this.DT_N = this.DT_N5;
    this.MS25DT = 10.0 * this.DT_N;
    this.MS04DT = 0.1 / this.DT_N;
    this.MSK5 = 0.48 * RAD;
    this.MSK6 = this.MSK16 = 15.3 * RAD;
    this.MSLIM1 = 0.024 * RAD;
    this.MSLIM2 = 0.016 * RAD;
    this.ddotG_last = [...this.ddotS];
    this.DotM_act = V3(0.0, 0.0, 0.0);
    this.DotM_last = V3(0.0, 0.0, 0.0);
    this.DotG_last = [...this.DotS];
    this.v.ZeroLVIMUPIPACounters();
    this.v.TLIBegun();
    }
    if (this.S4B_REIGN && this.MRS === false && this.T_2 <= 0.0) {
    this.v.SwitchSelector(SWITCH_SELECTOR_SIVB, 18);
    this.MRS = true;
    }
    if (this.v.SIVBInjectionDelay()) {
    if (this.LVDC_TB_ETime > 560.0) {
    } else if ((this.LVDC_TB_ETime >= 41.0 && this.LVDC_TB_ETime <= 41.1) || this.LVDC_TB_ETime > 497.3) {
    if (this.ModeCode26[MC26_StartTB6C] === false) {
    this.T2STAT[2] = false;
    this.Timer2Interrupt(true);
    this.DVASW = this.DVASW | MSKSSTB6C;
    this.SwitchSelectorProcessor(0);
    }
    }
    }
    break;
    case 7:
    if (this.ModeCode27[MC27_TB8EnableDCSCmdEnable] && this.LVDC_TB_ETime > this.t_TB8Start) {
    this.LVDC_Timebase = 8;
    this.TimeBaseChangeRoutine();
    this.TB8 = this.TI;
    this.ModeCode27[MC27_TB8_Started] = true;
    }
    if (this.LVDC_TB_ETime > 11729.0) {
    this.LVDC_Stop = true;
    return;
    }
    if (this.FixedAttitudeBurn && this.first_op && this.TMM - this.TB6 > this.DTB6N) {
    this.T_2R = this.TABLE15[1].T2IR;
    this.Tt_3R = this.TABLE15[1].T3PR;
    this.DVP = 2;
    this.first_op = false;
    this.LVDC_Timebase = 6;
    this.TimeBaseChangeRoutine();
    this.TB6 = this.TI;
    }
    break;
    case 8:
    if (this.ImpactBurnEnabled && !this.ImpactBurnInProgress && this.LVDC_TB_ETime > this.T_ImpactBurn) {
    this.v.SwitchSelector(SWITCH_SELECTOR_SIVB, 42);
    this.v.SwitchSelector(SWITCH_SELECTOR_SIVB, 101);
    this.ImpactBurnInProgress = true;
    }
    if (this.ImpactBurnEnabled && this.ImpactBurnInProgress && this.LVDC_TB_ETime > this.T_ImpactBurn + this.dT_ImpactBurn) {
    this.v.SwitchSelector(SWITCH_SELECTOR_SIVB, 43);
    this.v.SwitchSelector(SWITCH_SELECTOR_SIVB, 102);
    this.ImpactBurnEnabled = false;
    this.ImpactBurnInProgress = false;
    }
    if (this.LVDC_TB_ETime > 30000.0) {
    this.LVDC_Stop = true;
    return;
    }
    break;
    }
    if (this.ModeCode25[MC25_BeginTB0] && this.init === false) {
    this.VariableLaunchWindow();
    if (this.TerminalConditions === false) {
    if (this.Direct_Ascent) {
    this.tgt_index = 0;
    while (this.tgt_index < 14 && this.t_D > this.TABLE15[0].target[this.tgt_index].t_D) {
    this.tgt_index++;
    }
    if (this.tgt_index < 1) {
    this.tgt_index = 1;
    }
    let tdint0;
    let tdint1;
    tdint0 = this.TABLE15[0].target[this.tgt_index - 1].t_D;
    tdint1 = this.TABLE15[0].target[this.tgt_index].t_D;
    this.C_3 = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].C_3, this.TABLE15[0].target[this.tgt_index].C_3, this.t_D);
    this.e = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].e_N, this.TABLE15[0].target[this.tgt_index].e_N, this.t_D);
    this.alpha_D = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].alpha_D * RAD, this.TABLE15[0].target[this.tgt_index].alpha_D * RAD, this.t_D);
    this.f = this.TABLE15[0].f * RAD;
    this.eps_3 = 0.0;
    this.ROT = true;
    this.dV_B = this.TABLE15[0].dV_BR;
    }
    this.p = (this.mu / this.C_3) * (Math.pow(this.e, 2) - 1.0);
    this.K_5 = Math.sqrt(this.mu / this.p);
    this.R_T = this.p / (1.0 + this.e * Math.cos(this.f));
    this.V_T = this.K_5 * Math.sqrt((1.0 + 2.0 * this.e * Math.cos(this.f) + Math.pow(this.e, 2)));
    this.gamma_T = Math.atan2((this.e * (Math.sin(this.f))), (1 + (this.e * (Math.cos(this.f)))));
    this.G_T = -this.mu / Math.pow(this.R_T, 2);
    }
    this.MX_A[0][0] = Math.cos(this.PHI);
    this.MX_A[0][1] = Math.sin(this.PHI) * Math.sin(this.Azimuth);
    this.MX_A[0][2] = -(Math.sin(this.PHI) * Math.cos(this.Azimuth));
    this.MX_A[1][0] = -Math.sin(this.PHI);
    this.MX_A[1][1] = Math.cos(this.PHI) * Math.sin(this.Azimuth);
    this.MX_A[1][2] = -(Math.cos(this.PHI) * Math.cos(this.Azimuth));
    this.MX_A[2][0] = 0;
    this.MX_A[2][1] = Math.cos(this.Azimuth);
    this.MX_A[2][2] = Math.sin(this.Azimuth);
    this.MX_B[0][0] = Math.cos(this.theta_N);
    this.MX_B[0][1] = 0;
    this.MX_B[0][2] = Math.sin(this.theta_N);
    this.MX_B[1][0] = Math.sin(this.theta_N) * Math.sin(this.Inclination);
    this.MX_B[1][1] = Math.cos(this.Inclination);
    this.MX_B[1][2] = -Math.cos(this.theta_N) * Math.sin(this.Inclination);
    this.MX_B[2][0] = -Math.sin(this.theta_N) * Math.cos(this.Inclination);
    this.MX_B[2][1] = Math.sin(this.Inclination);
    this.MX_B[2][2] = Math.cos(this.theta_N) * Math.cos(this.Inclination);
    this.MX_G = mul(this.MX_B, this.MX_A);
    this.theta_E = this.theta_EO + this.TVRATE * this.t_D;
    this.MEG = M3(Math.cos(this.theta_E), Math.sin(this.theta_E), 0.0, 0.0, 0.0, -1.0, -Math.sin(this.theta_E), Math.cos(this.theta_E), 0.0);
    this.MX_EPH = mul(transpose(this.MX_A), this.MEG);
    this.W_ES = mulS(mulS(V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2]), -1), this.omega_E);
    this.PosS = mulS(V3(Math.cos(this.PHI - this.PHIP), Math.sin(this.PHI - this.PHIP) * Math.sin(this.Azimuth), -Math.sin(this.PHI - this.PHIP) * Math.cos(this.Azimuth)), this.R_L);
    this.DotS = mulS(mulS(V3(0, Math.cos(this.PHIP) * Math.cos(this.Azimuth), Math.cos(this.PHIP) * Math.sin(this.Azimuth)), this.R_L), this.omega_E);
    this.ddotG_last = this.GravitationSubroutine(this.PosS, true);
    this.DotG_last = [...this.DotS];
    this.v.ReleaseLVIMUCDUs();
    let align = this.v.GetTheodoliteAlignment(this.Azimuth);
    this.v.DriveLVIMUGimbals(align[0], align[1], align[2]);
    this.v.ReleaseLVIMU();
    this.CountPIPA = true;
    this.PCommandedAttitude[0] = align[0];
    this.PCommandedAttitude[1] = 0;
    this.PCommandedAttitude[2] = 0;
    this.CommandedAttitude = [...this.PCommandedAttitude];
    this.VCCYA = this.PCommandedAttitude[1];
    this.VCCZA = this.PCommandedAttitude[2];
    this.DChi_apo = V3(0, 0, 0);
    this.MF[0] = this.MF[1] = this.MF[2] = this.MF[3] = this.MF[4] = this.MFSArr[0] = this.MFSArr[1] = this.MFSArr[2] = this.MFSArr[3] = this.MFS = this.MF0;
    this.v.ZeroLVIMUPIPACounters();
    this.sinceLastCycle = 0;
    this.init = true;
    this.v.SetOutputRegisterBit(FiringCommitEnable, true);
    return;
    }
    if (this.poweredflight === false) {
    return;
    }
    this.sinceLastCycle += simdt;
    if (this.sinceLastCycle < this.DT_N) {
    return;
    }
    this.sinceLastCycle = 0;
    this.IGMCycle++;
    this.NonInterruptSequencer(true);
    } else {
    this.v.SetFCCAttitudeError(V3(0, 0, 0));
    }
  }
  IterativeGuidanceMode() {
    let lbl = 0;
    let hslb = false;
    if (this.HSL === false) {
    if (this.S4B_REIGN) {
    let by = false;
    if (this.MRS) {
    this.Tt_3 += this.T_2 * (this.dotM_2 / this.dotM_3);
    if (this.t_B2 <= this.t_B4) {
    lbl = 1;
    } else {
    this.t_B4 += this.dt_c;
    }
    } else if (this.T_2 < 0) {
    this.P_c += this.dt_c;
    if (this.P_c > this.K_pc) {
    this.MRS = true;
    this.t_B2 = 0;
    }
    } else {
    by = true;
    }
    if (lbl === 0) {
    if (by === false) {
    this.tau3 += this.T_2 * (this.dotM_2 / this.dotM_3);
    this.T_2 = 0;
    }
    if (this.Ct >= this.Ct_o) {
    lbl = 2;
    } else {
    this.tau2 = this.tau2N + (this.V_ex2 * this.MFS - this.dt_c / 2.0 - this.tau2N) * Math.pow(this.Ct / this.Ct_o, 4);
    this.tau2N -= this.dt_c;
    this.Ct += this.dt_c;
    lbl = 3;
    }
    }
    }
    if (lbl === 1 || (lbl === 0 && this.S4B_IGN === true)) {
    if (lbl === 1 || this.Ct >= this.Ct_o) {
    this.tau3 = this.V_ex3 * this.MFS;
    } else {
    this.tau3 = this.tau3N + (this.V_ex3 * this.MFS - this.dt_c / 2 - this.tau3N) * Math.pow((this.Ct / this.Ct_o), 4);
    this.tau3N = this.tau3N - this.dt_c;
    this.Ct = this.Ct + this.dt_c;
    }
    this.GATE = false;
    this.T_c = 0;
    this.T_2 = 0;
    this.T_1 = 0;
    } else if (lbl === 0 && this.S2_BURNOUT === true) {
    if (this.T_c < 0) {
    this.T_c = 0;
    } else {
    this.GATE = true;
    }
    this.T_2 = 0;
    this.T_1 = 0;
    } else if (lbl >= 2 || this.MRS === true) {
    if (lbl !== 3) {
    if (lbl === 2 || this.t_B1 <= this.t_B3) {
    this.tau2 = this.V_ex2 * this.MFS;
    } else {
    this.t_B3 += this.dt_c;
    this.tau2 = this.tau2 + (this.T_1 * (this.dotM_1 / this.dotM_2));
    }
    }
    if (this.T_2 > 0) {
    this.T_2 = this.T_2 + this.T_1 * (this.dotM_1 / this.dotM_2);
    this.T_1 = 0;
    } else {
    this.T_2 = 0;
    this.T_1 = 0;
    }
    if (!this.S4B_REIGN && this.T_2 <= this.ART) {
    if (this.SIIOrbitInsertion) {
    this.DVASW = this.DVASW | MSKSST3A;
    this.SwitchSelectorProcessor(0);
    this.S4B_IGN = true;
    this.S2_BURNOUT = true;
    } else {
    this.GATE = true;
    }
    }
    } else {
    if (this.T_1 < 0) {
    this.tau2 = this.tau2 + (this.T_1 * (this.dotM_1 / this.dotM_2));
    if (this.T_2 > 0) {
    this.T_2 = this.T_2 + this.T_1 * (this.dotM_1 / this.dotM_2);
    this.T_1 = 0;
    } else {
    this.T_2 = 0;
    this.T_1 = 0;
    }
    } else {
    this.tau1 = this.V_ex1 * this.MFS;
    }
    }
    if (this.FixedAttitudeBurn && this.LVDC_Timebase === 6) {
    if (this.MRS === false) {
    this.T_2 = this.T_2 - this.dt_c;
    } else {
    this.Tt_3 = this.Tt_3 - this.dt_c;
    }
    if (this.Tt_3 <= 0 && this.S4B_REIGN === true) {
    this.DVASW = this.DVASW | MSKSSS4C1;
    this.SwitchSelectorProcessor(0);
    }
    return;
    }
    this.Pos4 = mul(this.MX_G, this.PosS);
    this.L_1 = this.V_ex1 * slog(this.tau1 / (this.tau1 - this.T_1));
    this.J_1 = (this.L_1 * this.tau1) - (this.V_ex1 * this.T_1);
    this.S_1 = (this.L_1 * this.T_1) - this.J_1;
    this.Q_1 = (this.S_1 * this.tau1) - ((this.V_ex1 * Math.pow(this.T_1, 2)) / 2);
    this.P_1 = (this.J_1 * this.tau1) - ((this.V_ex1 * Math.pow(this.T_1, 2)) / 2);
    this.U_1 = (this.Q_1 * this.tau1) - ((this.V_ex1 * Math.pow(this.T_1, 3)) / 6);
    this.L_2 = this.V_ex2 * slog(this.tau2 / (this.tau2 - this.T_2));
    this.J_2 = (this.L_2 * this.tau2) - (this.V_ex2 * this.T_2);
    this.S_2 = (this.L_2 * this.T_2) - this.J_2;
    this.Q_2 = (this.S_2 * this.tau2) - ((this.V_ex2 * Math.pow(this.T_2, 2)) / 2);
    this.P_2 = (this.J_2 * this.tau2) - ((this.V_ex2 * Math.pow(this.T_2, 2)) / 2);
    this.U_2 = (this.Q_2 * this.tau2) - ((this.V_ex2 * Math.pow(this.T_2, 3)) / 6);
    this.L_12 = this.L_1 + this.L_2;
    this.J_12 = this.J_1 + this.J_2 + (this.L_2 * this.T_1);
    this.S_12 = this.S_1 - this.J_2 + (this.L_12 * (this.T_2 + this.T_c));
    this.Q_12 = this.Q_1 + this.Q_2 + (this.S_2 * this.T_1) + (this.J_1 * this.T_2);
    this.P_12 = this.P_1 + this.P_2 + (this.T_1 * ((2 * this.J_2) + (this.L_2 * this.T_1)));
    this.U_12 = this.U_1 + this.U_2 + (this.T_1 * ((2 * this.Q_2) + (this.S_2 * this.T_1))) + (this.T_2 * this.P_1);
    this.Lt_3 = this.V_ex3 * slog(this.tau3 / (this.tau3 - this.Tt_3));
    this.Jt_3 = (this.Lt_3 * this.tau3) - (this.V_ex3 * this.Tt_3);
    this.Lt_Y = (this.L_12 + this.Lt_3);
    while (true) {
    if (this.Tt_T <= this.eps_1) {
    this.sin_gam = ((this.PosS[0] * this.DotS[0]) + (this.PosS[1] * this.DotS[1]) + (this.PosS[2] * this.DotS[2])) / (this.R * this.V);
    this.cos_gam = Math.pow(1.0 - Math.pow(this.sin_gam, 2), 0.5);
    this.dot_phi_1 = (this.V * this.cos_gam) / this.R;
    this.dot_phi_T = (this.V_T * Math.cos(this.gamma_T)) / this.R_T;
    this.phi_T = Math.atan2(this.Pos4[2], this.Pos4[0]) + (((this.dot_phi_1 + this.dot_phi_T) / 2.0) * this.Tt_T);
    } else {
    this.d2 = (this.V * this.Tt_T) - this.Jt_3 + (this.Lt_Y * this.Tt_3) - (this.ROV / this.V_ex3) * ((this.tau1 - this.T_1) * this.L_1 + (this.tau2 - this.T_2) * this.L_2 + (this.tau3 - this.Tt_3) * this.Lt_3) * (this.Lt_Y + this.V - this.V_T);
    this.phi_T = Math.atan2(this.Pos4[2], this.Pos4[0]) + (1.0 / this.R_T) * (this.S_12 + this.d2) * Math.cos(this.gamma_T);
    }
    if (!(this.Tt_T <= this.eps_3)) {
    this.f = this.phi_T + this.alpha_D;
    this.R_T = this.p / (1 + ((this.e * (Math.cos(this.f)))));
    this.V_T = this.K_5 * Math.pow(1 + ((2 * this.e) * (Math.cos(this.f))) + Math.pow(this.e, 2), 0.5);
    this.gamma_T = Math.atan2((this.e * (Math.sin(this.f))), (1 + (this.e * (Math.cos(this.f)))));
    this.G_T = -this.mu / Math.pow(this.R_T, 2);
    }
    if (this.ROT) {
    this.xi_T = this.R_T * Math.cos(this.gamma_T);
    this.dot_zeta_T = this.V_T;
    this.dot_xi_T = 0.0;
    this.ddot_zeta_GT = this.G_T * Math.sin(this.gamma_T);
    this.ddot_xi_GT = this.G_T * Math.cos(this.gamma_T);
    this.phi_T = this.phi_T - this.gamma_T;
    } else {
    this.xi_T = this.R_T;
    this.dot_zeta_T = this.V_T * (Math.cos(this.gamma_T));
    this.dot_xi_T = this.V_T * (Math.sin(this.gamma_T));
    this.ddot_zeta_GT = 0;
    this.ddot_xi_GT = this.G_T;
    }
    this.MX_phi_T[0][0] = (Math.cos(this.phi_T));
    this.MX_phi_T[0][1] = 0;
    this.MX_phi_T[0][2] = ((Math.sin(this.phi_T)));
    this.MX_phi_T[1][0] = 0;
    this.MX_phi_T[1][1] = 1;
    this.MX_phi_T[1][2] = 0;
    this.MX_phi_T[2][0] = (-Math.sin(this.phi_T));
    this.MX_phi_T[2][1] = 0;
    this.MX_phi_T[2][2] = (Math.cos(this.phi_T));
    this.MX_K = mul(this.MX_phi_T, this.MX_G);
    this.PosXEZ = mul(this.MX_K, this.PosS);
    this.DotXEZ = mul(this.MX_K, this.DotS);
    let RTT_T1 = [0, 0, 0];
    let RTT_T2 = [0, 0, 0];
    RTT_T1[0] = this.ddot_xi_GT;
    RTT_T1[1] = 0;
    RTT_T1[2] = this.ddot_zeta_GT;
    RTT_T2 = [...this.ddotG_act];
    RTT_T2 = mul(this.MX_K, RTT_T2);
    RTT_T1 = add(RTT_T1, RTT_T2);
    this.DDotXEZ_G = V3(0.5 * RTT_T1[0], 0.5 * RTT_T1[1], 0.5 * RTT_T1[2]);
    this.dot_dxit = this.dot_xi_T - this.DotXEZ[0] - (this.DDotXEZ_G[0] * this.Tt_T);
    this.dot_detat = -this.DotXEZ[1] - (this.DDotXEZ_G[1] * this.Tt_T);
    this.dot_dzetat = this.dot_zeta_T - this.DotXEZ[2] - (this.DDotXEZ_G[2] * this.Tt_T);
    this.dV = Math.pow((Math.pow(this.dot_dxit, 2) + Math.pow(this.dot_detat, 2) + Math.pow(this.dot_dzetat, 2)), 0.5);
    this.dL_3 = (((Math.pow(this.dot_dxit, 2) + Math.pow(this.dot_detat, 2) + Math.pow(this.dot_dzetat, 2)) / this.Lt_Y) - this.Lt_Y) / 2;
    this.dT_3 = (this.dL_3 * (this.tau3 - this.Tt_3)) / this.V_ex3;
    this.T_3 = this.Tt_3 + this.dT_3;
    this.T_T = this.Tt_T + this.dT_3;
    if (!(this.UP > 0)) {
    this.UP = 1;
    this.Tt_3 = this.T_3;
    this.Tt_T = this.T_T;
    this.Lt_3 = this.Lt_3 + this.dL_3;
    this.Lt_Y = this.Lt_Y + this.dL_3;
    this.Jt_3 = this.Jt_3 + (this.dL_3 * this.T_3);
    continue;
    }
    break;
    }
    this.L_3 = this.Lt_3 + this.dL_3;
    this.J_3 = this.Jt_3 + (this.dL_3 * this.T_3);
    this.S_3 = (this.L_3 * this.T_3) - this.J_3;
    this.Q_3 = (this.S_3 * this.tau3) - ((this.V_ex3 * Math.pow(this.T_3, 2)) / 2);
    this.P_3 = (this.J_3 * (this.tau3 + (2 * this.T_1c))) - ((this.V_ex3 * Math.pow(this.T_3, 2)) / 2);
    this.U_3 = (this.Q_3 * (this.tau3 + (2 * this.T_1c))) - ((this.V_ex3 * Math.pow(this.T_3, 3)) / 6);
    this.dot_dxi = this.dot_dxit - (this.DDotXEZ_G[0] * this.dT_3);
    this.dot_deta = this.dot_detat - (this.DDotXEZ_G[1] * this.dT_3);
    this.dot_dzeta = this.dot_dzetat - (this.DDotXEZ_G[2] * this.dT_3);
    this.L_Y = this.L_12 + this.L_3;
    this.tchi_y_last = this.tchi_y;
    this.tchi_p_last = this.tchi_p;
    this.tchi_y = Math.atan2(this.dot_deta, Math.pow(Math.pow(this.dot_dxi, 2) + Math.pow(this.dot_dzeta, 2), 0.5));
    this.tchi_p = Math.atan2(this.dot_dxi, this.dot_dzeta);
    this.UP = -1;
    if (this.CHIBARSTEER === false && this.Tt_T <= this.eps_2) {
    if (this.BOOST) {
    this.ModeCode25[MC25_TerminalGuidanceFirstBurn] = true;
    this.DT_N = this.DT_N4;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    } else {
    this.ModeCode26[MC26_TerminalGuidanceSecondBurn] = true;
    this.DT_N = this.DT_N4;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    }
    this.CHIBARSTEER = true;
    }
    if (this.CHIBARSTEER) {
    this.K_1 = 0;
    this.K_2 = 0;
    this.K_3 = 0;
    this.K_4 = 0;
    hslb = true;
    } else {
    this.J_Y = this.J_12 + this.J_3 + (this.L_3 * this.T_1c);
    this.S_Y = this.S_12 - this.J_3 + (this.L_Y * this.T_3);
    this.Q_Y = this.Q_12 + this.Q_3 + (this.S_3 * this.T_1c) + ((this.T_c + this.T_3) * this.J_12);
    this.K_Y = this.L_Y / this.J_Y;
    this.D_Y = this.S_Y - (this.K_Y * this.Q_Y);
    this.deta = this.PosXEZ[1] + (this.DotXEZ[1] * this.T_T) + ((this.DDotXEZ_G[1] * Math.pow(this.T_T, 2)) / 2) + (this.S_Y * (Math.sin(this.tchi_y)));
    this.K_3 = this.deta / (this.D_Y * (Math.cos(this.tchi_y)));
    this.K_4 = this.K_Y * this.K_3;
    this.L_P = this.L_Y * Math.cos(this.tchi_y);
    this.C_2 = Math.cos(this.tchi_y) + (this.K_3 * Math.sin(this.tchi_y));
    this.C_4 = this.K_4 * Math.sin(this.tchi_y);
    this.J_P = (this.J_Y * this.C_2) - (this.C_4 * (this.P_12 + this.P_3 + (Math.pow(this.T_1c, 2) * this.L_3)));
    this.S_P = (this.S_Y * this.C_2) - (this.C_4 * this.Q_Y);
    this.Q_P = (this.Q_Y * this.C_2) - (this.C_4 * (this.U_12 + this.U_3 + (Math.pow(this.T_1c, 2) * this.S_3) + ((this.T_3 + this.T_c) * this.P_12)));
    this.K_P = this.L_P / this.J_P;
    this.D_P = this.S_P - (this.K_P * this.Q_P);
    this.dxi = this.PosXEZ[0] - this.xi_T + (this.DotXEZ[0] * this.T_T) + ((this.DDotXEZ_G[0] * Math.pow(this.T_T, 2)) / 2) + (this.S_P * (Math.sin(this.tchi_p)));
    this.K_1 = this.dxi / (this.D_P * Math.cos(this.tchi_p));
    this.K_2 = this.K_P * this.K_1;
    }
    }
    if (this.HSL || hslb) {
    this.V_0 = this.V_1;
    this.V_1 = this.V_2;
    this.V_2 = this.V;
    this.dtt_1 = this.dtt_2;
    this.dtt_2 = this.dt_c;
    if (this.Tt_T <= this.eps_4 && this.V + this.V_TC >= this.V_T) {
    if (this.GATE5 === false && this.ModeCode26[MC26_Guidance_Reference_Failure] === false) {
    this.tchi_y = this.tchi_y_last;
    this.tchi_p = this.tchi_p_last;
    this.GATE = true;
    this.HSL = true;
    this.GATE5 = true;
    this.T_GO = this.T_3;
    this.DT_N = 0.7;
    if (this.BOOST) {
    this.DVASW = this.DVASW | MSKSSSPEC;
    } else {
    this.DVASW = this.DVASW | MSKSSS4C0;
    }
    this.SwitchSelectorProcessor(0);
    }
    if (this.BOOST === true) {
    if (this.LVDC_Timebase === 40) {
    this.t_3i = this.TB4a + this.T_c;
    } else {
    this.t_3i = this.TB4 + this.T_c;
    }
    this.dT_4 = this.TAS - this.t_3i - this.T_4N;
    if (Math.abs(this.dT_4) <= this.dT_LIM) {
    this.dTt_4 = this.dT_4;
    } else {
    this.dTt_4 = this.dT_LIM;
    }
    } else {
    let dotR = dot(this.PosS, this.DotS) / this.R;
    this.R_T = this.R + dotR * (this.T_GO - this.dt_c);
    this.V_T = Math.sqrt(this.C_3 + 2.0 * this.mu / this.R_T);
    this.dV_B = this.dV_BR;
    }
    this.a_2 = (((this.V_2 - this.V_1) * this.dtt_1) - ((this.V_1 - this.V_0) * this.dtt_2)) / (this.dtt_2 * this.dtt_1 * (this.dtt_2 + this.dtt_1));
    this.a_1 = ((this.V_2 - this.V_1) / this.dtt_2) + (this.a_2 * this.dtt_2);
    this.T_GO = ((this.V_T - this.dV_B) - this.V_2) / (this.a_1 + this.a_2 * this.T_GO);
    this.T_CO = this.TAS + this.T_GO;
    return;
    }
    }
    if (this.BOOST) {
    if (this.S4B_IGN) {
    this.T_3 = this.T_3 - this.dt_c;
    } else {
    if (this.S2_BURNOUT) {
    this.T_c = this.T_c - this.dt_c;
    } else {
    if (this.MRS === false) {
    this.T_1 = this.T_1 - this.dt_c;
    } else {
    if (this.t_B1 <= this.t_B3) {
    this.T_2 = this.T_2 - this.dt_c;
    } else {
    this.T_1 = (((this.dotM_1 * (this.t_B3 - this.t_B1)) - (this.dotM_2 * this.t_B3)) * this.DT_N) / (this.dotM_1 * this.t_B1);
    }
    }
    }
    }
    } else {
    if (this.MRS) {
    if (this.t_B2 <= this.t_B4) {
    this.T_3 = this.T_3 - this.dt_c;
    } else {
    this.T_2 = (this.dotM_2 * (this.t_B4 - this.t_B2) - this.dotM_3 * this.t_B4) * this.dt_c / (this.dotM_2 * this.t_B2);
    }
    } else {
    this.T_2 = this.T_2 - this.dt_c;
    }
    }
    this.Tt_3 = this.T_3;
    this.T_1c = this.T_1 + this.T_2 + this.T_c;
    this.Tt_T = this.T_1c + this.Tt_3;
    if (this.GATE) {
    return;
    } else {
    this.Xtt_y = ((this.tchi_y) - this.K_3 + (this.K_4 * this.DT_N));
    this.Xtt_p = ((this.tchi_p) - this.K_1 + (this.K_2 * this.DT_N)) - this.phi_T - PI05;
    this.sin_chi_Yit = Math.sin(this.Xtt_p);
    this.cos_chi_Yit = Math.cos(this.Xtt_p);
    this.sin_chi_Zit = Math.sin(this.Xtt_y);
    this.cos_chi_Zit = Math.cos(this.Xtt_y);
    this.CommandedAttitude[0] = 0.0 * RAD;
    if (this.ModeCode26[MC26_SMCActive] === true) {
    this.SteeringMisalignmentCorrection();
    }
    this.ChiComputations(1);
    }
  }
  TimeToGoToRestartAndBetaTest() {
    if (this.DPM[DIN20_SIVBIgnitionSequenceStart] === false && this.v.GetCMCSIVBIgnitionSequenceStart() && this.ModeCode26[MC26_Guidance_Reference_Failure]) { {
    this.InjectionInhibitCheck();
    return;
    }
    }
    if (this.GATE0) { {
    this.InjectionInhibitCheck();
    return;
    }
    }
    if (!this.GATE1) {
    if (this.GATE2) {
    this.tgt_index = 0;
    while (this.tgt_index < 14 && this.t_D > this.TABLE15[1].target[this.tgt_index].t_D) {
    this.tgt_index++;
    }
    if (this.tgt_index < 1) {
    this.tgt_index = 1;
    }
    let tdint0;
    let tdint1;
    tdint0 = this.TABLE15[1].target[this.tgt_index - 1].t_D;
    tdint1 = this.TABLE15[1].target[this.tgt_index].t_D;
    this.RAS = this.LinInter(tdint0, tdint1, this.TABLE15[1].target[this.tgt_index - 1].RAS * RAD, this.TABLE15[1].target[this.tgt_index].RAS * RAD, this.t_D);
    this.DEC = this.LinInter(tdint0, tdint1, this.TABLE15[1].target[this.tgt_index - 1].DEC * RAD, this.TABLE15[1].target[this.tgt_index].DEC * RAD, this.t_D);
    this.C_3 = this.LinInter(tdint0, tdint1, this.TABLE15[1].target[this.tgt_index - 1].C_3, this.TABLE15[1].target[this.tgt_index].C_3, this.t_D);
    this.cos_sigma = this.LinInter(tdint0, tdint1, this.TABLE15[1].target[this.tgt_index - 1].cos_sigma, this.TABLE15[1].target[this.tgt_index].cos_sigma, this.t_D);
    this.e_N = this.LinInter(tdint0, tdint1, this.TABLE15[1].target[this.tgt_index - 1].e_N, this.TABLE15[1].target[this.tgt_index].e_N, this.t_D);
    this.f = this.TABLE15[1].f * RAD;
    this.beta = this.TABLE15[1].beta * RAD;
    this.alpha_TS = this.TABLE15[1].alphaS_TS * RAD;
    this.T_ST = this.TABLE15[1].T_ST;
    this.R_N = this.TABLE15[1].R_N;
    this.tau3R = this.TABLE15[1].TAU3R;
    this.Tt_3R = this.TABLE15[1].T3PR;
    this.T_2R = this.TABLE15[1].T2IR;
    this.dV_BR = this.TABLE15[1].dV_BR;
    this.TargetVector = V3(Math.cos(this.RAS) * Math.cos(this.DEC), Math.sin(this.RAS) * Math.cos(this.DEC), Math.sin(this.DEC));
    this.GATE1 = true;
    } else {
    this.tgt_index = 0;
    while (this.tgt_index < 14 && this.t_D > this.TABLE15[0].target[this.tgt_index].t_D) {
    this.tgt_index++;
    }
    if (this.tgt_index < 1) {
    this.tgt_index = 1;
    }
    let tdint0;
    let tdint1;
    tdint0 = this.TABLE15[0].target[this.tgt_index - 1].t_D;
    tdint1 = this.TABLE15[0].target[this.tgt_index].t_D;
    this.RAS = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].RAS * RAD, this.TABLE15[0].target[this.tgt_index].RAS * RAD, this.t_D);
    this.DEC = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].DEC * RAD, this.TABLE15[0].target[this.tgt_index].DEC * RAD, this.t_D);
    this.C_3 = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].C_3, this.TABLE15[0].target[this.tgt_index].C_3, this.t_D);
    this.cos_sigma = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].cos_sigma, this.TABLE15[0].target[this.tgt_index].cos_sigma, this.t_D);
    this.e_N = this.LinInter(tdint0, tdint1, this.TABLE15[0].target[this.tgt_index - 1].e_N, this.TABLE15[0].target[this.tgt_index].e_N, this.t_D);
    this.f = this.TABLE15[0].f * RAD;
    this.beta = this.TABLE15[0].beta * RAD;
    this.alpha_TS = this.TABLE15[0].alphaS_TS * RAD;
    this.T_ST = this.TABLE15[0].T_ST;
    this.R_N = this.TABLE15[0].R_N;
    this.tau3R = this.TABLE15[0].TAU3R;
    this.T_2R = this.TABLE15[0].T2IR;
    this.Tt_3R = this.TABLE15[0].T3PR;
    this.dV_BR = this.TABLE15[0].dV_BR;
    this.TargetVector = V3(Math.cos(this.RAS) * Math.cos(this.DEC), Math.sin(this.RAS) * Math.cos(this.DEC), Math.sin(this.DEC));
    this.GATE1 = this.GATE2 = true;
    }
    }
    if (this.TU) {
    if (this.TU10) {
    } else {
    this.alpha_D_op = 0;
    this.first_op = false;
    if (this.TMM - this.TB5 - this.T_RP < 0) {
    return;
    } {
    this.InjectionInhibitCheck();
    return;
    }
    }
    }
    if (this.ModeCode27[MC27_TDE_Enable]) {
    return;
    }
    if (this.LVDC_TB_ETime - this.T_ST < 0) {
    return;
    }
    this.theta_E = this.theta_EO + this.TVRATE * this.t_D;
    this.MEG = M3(Math.cos(this.theta_E), Math.sin(this.theta_E), 0.0, 0.0, 0.0, -1.0, -Math.sin(this.theta_E), Math.cos(this.theta_E), 0.0);
    this.MX_EPH = mul(transpose(this.MX_A), this.MEG);
    this.T_P = mul(this.MX_EPH, unit(this.TargetVector));
    this.N = unit(cross(this.R_OG, this.DotS));
    this.PosP = cross(this.N, unit(this.R_OG));
    this.Sbar = add(mulS(unit(this.R_OG), Math.cos(this.beta)), mulS(this.PosP, Math.sin(this.beta)));
    this.DotP = cross(this.N, mulS(this.DotS, 1 / (len(this.R_OG))));
    this.Sbardot = add(mulS(mulS(this.DotS, 1 / (len(this.PosS))), Math.cos(this.beta)), mulS(this.DotP, Math.sin(this.beta)));
    if (dot(this.Sbardot, this.T_P) < 0 && dot(this.Sbar, this.T_P) <= Math.cos(this.alpha_TS)) { {
    this.InjectionInhibitCheck();
    return;
    }
    } else {
    return;
    }
  }
  InjectionInhibitCheck() {
    if (this.v.SIVBInjectionDelay() && this.LVDC_Timebase !== 6) {
    if (this.first_op === false) {
    this.GATE0 = false;
    this.ModeCode27[MC27_TDE_Enable] = true;
    return;
    } else {
    this.GATE0 = this.GATE1 = false;
    this.first_op = false;
    return;
    }
    } else if (!this.GATE0) {
    this.GATE0 = true;
    this.LVDC_Timebase = 6;
    this.TimeBaseChangeRoutine();
    this.TB6 = this.TI;
    }
  }
  RestartCalculations() {
    let o3 = false;
    if (this.TU) {
    if (!this.TU10) {
    this.p = (this.mu / this.C_3) * (Math.pow(this.e, 2) - 1);
    o3 = true;
    }
    }
    if (o3 === false) {
    this.cos_psiT = dot(this.Sbar, this.T_P);
    this.sin_psiT = Math.sqrt(1.0 - Math.pow(this.cos_psiT, 2));
    this.Sbar_1 = mulS((sub(mulS(this.Sbar, this.cos_psiT), this.T_P)), (1.0 / this.sin_psiT));
    this.Cbar_1 = cross(this.Sbar_1, this.Sbar);
    this.Inclination = Math.acos(dot(V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2]), this.Cbar_1));
    this.X_1 = dot(V3(this.MX_A[2][0], this.MX_A[2][1], this.MX_A[2][2]), cross(this.Cbar_1, V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2])));
    this.X_2 = dot(V3(this.MX_A[0][0], this.MX_A[0][1], this.MX_A[0][2]), cross(this.Cbar_1, V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2])));
    this.theta_N = Math.atan2(this.X_1, this.X_2);
    this.p_N = this.mu / this.C_3 * (Math.pow(this.e_N, 2) - 1.0);
    this.T_M = this.p_N / (1.0 - this.e_N * this.cos_sigma);
    this.R = len(this.PosS);
    this.e = this.R / this.R_N * (this.e_N - 1) + 1.0;
    this.p = this.mu / this.C_3 * (Math.pow(this.e, 2) - 1.0);
    if (this.alpha_D_op) {
    this.alpha_D = Math.acos(dot(this.Sbar, this.T_P)) - Math.acos((1.0 - this.p / this.T_M) / this.e) + Math.atan2(dot(this.Sbar_1, cross(this.Cbar_1, V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2]))), dot(this.Sbar, cross(this.Cbar_1, V3(this.MX_A[1][0], this.MX_A[1][1], this.MX_A[1][2]))));
    } else {
    this.alpha_D = this.TABLE15[1].target[this.tgt_index].alpha_D;
    }
    }
    this.MX_B = M3(Math.cos(this.theta_N), 0, Math.sin(this.theta_N), Math.sin(this.theta_N) * Math.sin(this.Inclination), Math.cos(this.Inclination), -Math.cos(this.theta_N) * Math.sin(this.Inclination), -Math.sin(this.theta_N) * Math.cos(this.Inclination), Math.sin(this.Inclination), Math.cos(this.theta_N) * Math.cos(this.Inclination));
    this.MX_G = mul(this.MX_B, this.MX_A);
    this.R_T = this.p / (1.0 + this.e * Math.cos(this.f));
    this.K_5 = Math.sqrt(this.mu / this.p);
    this.V_T = this.K_5 * Math.sqrt(1.0 + 2.0 * this.e * Math.cos(this.f) + Math.pow(this.e, 2));
    this.gamma_T = Math.atan((this.e * Math.sin(this.f)) / (1.0 + this.e * Math.cos(this.f)));
    this.G_T = -this.mu / Math.pow(this.R_T, 2);
    this.Ct = 0.0;
    this.dotM_2 = this.dotM_2R;
    this.dotM_3 = this.dotM_3R;
    this.P_c = 0.0;
    this.ROT = this.ROTR;
    this.ROV = this.ROVR;
    this.T_2 = this.T_2R;
    this.T_1c = this.T_2;
    this.Tt_3 = this.Tt_3R - this.K_T3 * this.dTt_4;
    this.Tt_T = this.T_2 + this.Tt_3;
    this.t_B4 = 0.0;
    this.V_ex2 = this.V_ex2R;
    this.V_ex3 = this.V_ex3R;
    this.V_TC = 150;
    this.eps_1 = this.eps_1R;
    this.eps_2 = this.eps_2R;
    this.eps_3 = this.eps_3R;
    this.eps_4 = this.eps_4R;
    this.tau3 = this.tau3R - this.dTt_4;
    this.NISTAT[6] = false;
  }
  EventAction() {
    switch (this.EPTABLE[this.EPTINDX]) {
    case -1:
    break;
    case 1:
    break;
    case 2:
    this.DPM[DIN24_Liftoff] = false;
    this.MLM = 2;
    break;
    case 3:
    this.StartTimeBase1(0);
    break;
    case 4:
    this.NISTAT[16] = true;
    break;
    case 5:
    this.NISTAT[8] = true;
    break;
    case 6:
    this.CommandedAttitude[2] = 1.25 * RAD;
    break;
    case 7:
    this.DPM[DIN11_SICInboardEngineOutB] = false;
    this.DPM[DIN14_SICOutboardEngineOut] = false;
    break;
    case 8:
    this.CommandedAttitude[2] = 0.0 * RAD;
    break;
    case 9:
    break;
    case 10:
    break;
    case 11:
    this.StartTimeBase2();
    break;
    case 12:
    break;
    case 13:
    this.DVIH[INT5_SICOutboardEnginesCutoffA] = false;
    this.DPM[DIN18_SICOutboardEngineCutoffB] = false;
    break;
    case 14:
    break;
    case 15:
    this.StartTimeBase3();
    break;
    case 16:
    this.SMCY = this.SMCZ = 0.0;
    this.DPM[DIN11_SICInboardEngineOutB] = true;
    this.DPM[DIN14_SICOutboardEngineOut] = true;
    break;
    case 17:
    break;
    case 18:
    break;
    case 19:
    break;
    case 20:
    this.NISTAT[8] = false;
    this.ModeCode25[MC25_StopPitchManeuver] = true;
    break;
    case 21:
    break;
    case 22:
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = false;
    this.DPM[DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB] = false;
    break;
    case 23:
    this.S2_IGNITION = true;
    this.t_21 = this.TMM;
    break;
    case 24:
    break;
    case 25:
    this.DPM[DIN19_SIIEnginesOut] = false;
    break;
    case 26:
    this.DPM[DIN13_SIIInboardEngineOut] = false;
    this.DPM[DIN21_SIIOutboardEngineOut] = false;
    break;
    case 27:
    this.NISTAT[3] = true;
    break;
    case 28:
    this.NISTAT[10] = true;
    this.ModeCode25[MC25_SII_IGMBeforeEMRC] = true;
    break;
    case 29:
    this.DT_N = this.DT_N3;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    break;
    case 30:
    this.DFSMC = true;
    break;
    case 31:
    this.ModeCode26[MC26_SMCActive] = true;
    break;
    case 32:
    break;
    case 33:
    this.DVIH[INT6_SIIEnginesCutoff] = false;
    break;
    case 34:
    break;
    case 35:
    this.SMCY = this.SMCZ = 0.0;
    this.ModeCode26[MC26_SMCActive] = false;
    this.MF[0] = this.MF[1] = this.MF[2] = this.MF[3] = this.MF[4] = this.MFSArr[0] = this.MFSArr[1] = this.MFSArr[2] = this.MFSArr[3] = this.MFS = this.MF1;
    break;
    case 36:
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = false;
    break;
    case 37:
    this.S4B_IGN = true;
    break;
    case 38:
    this.DVIH[INT4_SIVBEngineOutB] = false;
    this.DPM[DIN5_SIVBEngineOutA] = false;
    this.NISTAT[17] = true;
    break;
    case 39:
    this.NISTAT[3] = true;
    break;
    case 40:
    this.ModeCode26[MC26_SMCActive] = true;
    break;
    case 51:
    this.AttitudeManeuverState = 0;
    this.OGStatusWord[0] = true;
    this.DVIH[INT4_SIVBEngineOutB] = true;
    this.DPM[DIN5_SIVBEngineOutA] = true;
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = true;
    this.DPM[DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB] = true;
    this.DPM[DIN4_SpacecraftSeparation] = false;
    this.S4B_IGN = false;
    this.GATE = false;
    this.GATE5 = false;
    this.Tt_T = 1000;
    this.HSL = false;
    this.BOOST = false;
    this.CHIBARSTEER = false;
    this.DT_N = this.DT_N5;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    this.MSLIM1 = 0.024 * RAD;
    this.MSLIM2 = 0.016 * RAD;
    this.SMCY = this.SMCZ = 0.0;
    this.ModeCode26[MC26_SMCActive] = false;
    break;
    case 52:
    this.v.SetStage(STAGE_ORBIT_SIVB);
    break;
    case 53:
    this.AttitudeManeuverState = -1;
    this.alpha_1 = 0.0;
    this.alpha_2 = 0.0;
    this.CommandedAttitude[0] = 0.0;
    this.OGStatusWord[1] = true;
    break;
    case 54:
    this.PhaseActivator(false);
    this.DT_N = this.DT_N6;
    this.MSLIM1 = 0.06 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    this.MS25DT = 10.0 * this.DT_N;
    this.MS04DT = 0.1 / this.DT_N;
    if (this.ModeCode26[MC26_Guidance_Reference_Failure] === false) {
    this.MSK5 = 0.24 * RAD;
    }
    this.DPM[DIN20_SIVBIgnitionSequenceStart] = false;
    break;
    case 66:
    this.ModeCode27[MC27_SCInControl] = false;
    this.DPM[DIN20_SIVBIgnitionSequenceStart] = true;
    this.ModeCode26[MC26_SCInitOfSIVBCutoff] = false;
    this.ModeCode26[MC26_TB6a_Started] = false;
    this.ModeCode26[MC26_TB6b_Started] = false;
    this.ModeCode26[MC26_StartTB6C] = false;
    this.AttitudeManeuverState = -1;
    if (this.first_op) {
    this.alpha_1 = this.K_P1 + this.K_P2 * this.dTt_4;
    this.alpha_2 = this.K_Y1 + this.K_Y2 * this.dTt_4;
    this.CommandedAttitude[0] = 0.0 * RAD;
    } else {
    this.alpha_1 = 0 * RAD;
    this.alpha_2 = 0 * RAD;
    this.CommandedAttitude[0] = 0.0 * RAD;
    }
    break;
    case 67:
    break;
    case 68:
    this.DPM[DIN3_O2H2BurnerMalfunction] = false;
    break;
    case 69:
    break;
    case 70:
    this.DPM[DIN3_O2H2BurnerMalfunction] = true;
    break;
    case 71:
    break;
    case 72:
    this.DPM[DIN6_TLI_Inhibit] = true;
    this.DPM[DIN4_SpacecraftSeparation] = true;
    break;
    case 73:
    this.NISTAT[6] = true;
    break;
    case 74:
    this.NISTAT[3] = true;
    this.S4B_REIGN = true;
    this.MSLIM1 = 0.04 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    this.DT_N = this.DT_N3;
    this.MS25DT = 10.0 * this.DT_N;
    this.MS04DT = 0.1 / this.DT_N;
    break;
    case 75:
    this.DVIH[INT4_SIVBEngineOutB] = false;
    this.DPM[DIN5_SIVBEngineOutA] = false;
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = false;
    this.DPM[DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB] = false;
    break;
    case 76:
    this.NISTAT[10] = true;
    this.NISTAT[12] = false;
    break;
    case 77:
    this.DPM[DIN23_SCInitiationOfSIVBEngineCutoff] = false;
    this.DVIH[INT7_GuidanceReferenceRelease] = false;
    this.ModeCode26[MC26_SMCActive] = true;
    break;
    case 87:
    this.AttitudeManeuverState = 0;
    this.DVIH[INT4_SIVBEngineOutB] = true;
    this.DPM[DIN5_SIVBEngineOutA] = true;
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = true;
    this.DPM[DIN22_SCInitSIISIVBSepB_SIVBEngineCutoffB] = true;
    this.DPM[DIN23_SCInitiationOfSIVBEngineCutoff] = true;
    this.DVIH[INT7_GuidanceReferenceRelease] = true;
    this.DPM[DIN4_SpacecraftSeparation] = false;
    this.ModeCode26[MC26_SMCActive] = false;
    this.SMCY = this.SMCZ = 0.0;
    break;
    case 88:
    this.AttitudeManeuverState = -1;
    this.alpha_1 = 0.0;
    this.alpha_2 = 0.0;
    this.CommandedAttitude[0] = 0.0;
    break;
    case 89:
    this.PhaseActivator(false);
    this.DT_N = this.DT_N6;
    this.MSLIM1 = 0.06 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    this.MS25DT = 10.0 * this.DT_N;
    this.MS04DT = 0.1 / this.DT_N;
    if (this.ModeCode26[MC26_Guidance_Reference_Failure] === false) {
    this.MSK5 = 0.24 * RAD;
    }
    this.ddotS = [...this.ddotG_act];
    break;
    case 90:
    this.AttitudeManeuverState = -2;
    this.alpha_1 = this.XLunarAttitude[1];
    this.alpha_2 = this.XLunarAttitude[2];
    this.CommandedAttitude[0] = this.XLunarAttitude[0];
    this.MSLIM1 = 0.1 * RAD;
    this.MSLIM2 = 0.1 * RAD;
    this.EPTTIM[this.EPTINDX + 1] = this.DVTRR + 300.0;
    break;
    case 91:
    this.MSLIM1 = 0.06 * RAD;
    this.MSLIM2 = 0.04 * RAD;
    break;
    case 92:
    this.AttitudeManeuverState = -1;
    this.alpha_1 = this.XLunarSlingshotAttitude[1];
    this.alpha_2 = this.XLunarSlingshotAttitude[2];
    this.CommandedAttitude[0] = this.XLunarSlingshotAttitude[0];
    break;
    case 100:
    this.AttitudeManeuverState = -1;
    this.alpha_1 = this.XLunarSlingshotAttitude[1];
    this.alpha_2 = this.XLunarSlingshotAttitude[2];
    this.CommandedAttitude[0] = this.XLunarSlingshotAttitude[0];
    break;
    case 101:
    this.AttitudeManeuverState = -1;
    this.alpha_1 = this.XLunarCommAttitude[1];
    this.alpha_2 = this.XLunarCommAttitude[2];
    this.CommandedAttitude[0] = this.XLunarCommAttitude[0];
    break;
    case 102:
    this.SMCY = this.SMCZ = 0.0;
    this.ModeCode26[MC26_SMCActive] = false;
    this.MF[0] = this.MF[1] = this.MF[2] = this.MF[3] = this.MF[4] = this.MFSArr[0] = this.MFSArr[1] = this.MFSArr[2] = this.MFSArr[3] = this.MFS = this.MF1;
    break;
    case 103:
    this.DVIH[INT2_SCInitSIISIVBSepA_SIVBEngineCutoffA] = false;
    this.NISTAT[3] = true;
    break;
    case 104:
    this.S4B_IGN = true;
    this.NISTAT[10] = true;
    this.ModeCode25[MC25_SII_IGMBeforeEMRC] = true;
    this.DT_N = this.DT_N3;
    this.MS25DT = 25.0 * this.DT_N;
    this.MS04DT = 0.04 / this.DT_N;
    break;
    case 105:
    this.ModeCode26[MC26_SMCActive] = true;
    this.DVIH[INT4_SIVBEngineOutB] = false;
    this.DPM[DIN5_SIVBEngineOutA] = false;
    this.NISTAT[17] = true;
    break;
    }
  }
}
