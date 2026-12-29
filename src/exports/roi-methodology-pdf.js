'use strict';
const {buildTextPdf}=require('./executive-pdf');
const economic=require('../../public/economic-availability');

function buildRoiMethodologyPdf(report){
 if(!report?.customer||!report?.financials)throw new Error('Canonical ROI report is required.');
 const money=value=>economic.hasEconomicValue(value)?`${Number(value).toLocaleString()} ${report.currency}`:'Not yet established';
 const snapshot=report.financials.savedSnapshot;
 const drivers=(report.benefits||[]).map(x=>`${x.label}: ${money(x.annualValue)} per year`);
 const modelLabel=snapshot?`ROI Model v${(report.assumptions.modelVersion/10).toFixed(1)} | Saved historical figures`:'ROI Model v2.8';
 return buildTextPdf({title:'ROI Methodology & Calculation Detail',subtitle:`${report.customer.name} | ${modelLabel}`,audience:'internal',draft:true,sections:[
  {heading:'Model authority',lines:[snapshot?'This document preserves the economics of the saved historical version.':'ROI Model v2.8 / modelVersion 28 is the sole calculation authority. This document reports saved model results and does not independently recalculate ROI.']},
  {heading:'Governed economic summary',lines:[`Annual benefit: ${money(report.financials.annualBenefit)}`,`Contract benefit: ${money(report.financials.totalBenefit)}`,`Modeled customer investment: ${money(report.financials.totalInvestment)}`,`Net value: ${money(report.financials.netValue)}`,`Contract ROI: ${economic.percent(report.financials.contractRoi)}`,`Contract NPV: ${money(report.financials.npv)}`,...(snapshot?.fiveYearNpv==null?[]:[`Five-year NPV: ${money(snapshot.fiveYearNpv)}`]),`Payback: ${economic.paybackLabel({paybackMonths:report.financials.paybackMonths,investmentEstablished:report.financials.investmentEstablished,paybackState:report.financials.paybackState})}`]},
  {heading:'Counted annual value drivers',lines:drivers.length?drivers:[snapshot?'Reconciled historical value driver detail is unavailable.':'No positive value driver is currently active.']},
  {heading:'Model assumptions',lines:[`Contract term: ${report.contract.months==null?'Unavailable':report.contract.months+' months'}`,`Implementation period: ${report.contract.implementationMonths} months`,`Discount rate: ${(Number(report.assumptions.discountRate||0)*100).toFixed(1)}%`,`Customer-supported value: ${report.assumptions.customerSupportedValuePct}%`,...(snapshot?[]:['Overlap controls, contribution-margin treatment, ramp, and economic classifications remain governed by the canonical ROI engine.'])]}
 ]});
}
module.exports={buildRoiMethodologyPdf};
