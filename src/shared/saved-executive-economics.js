'use strict';

const {isLegacyFinancialSnapshot,scenarioFinancialSummary}=require('./scenario-financial-summary');

const sameAmount=(left,right)=>Number.isFinite(left)&&Number.isFinite(right)&&Math.abs(left-right)<0.005;

function savedExecutiveEconomics(data,calculation){
 if(!isLegacyFinancialSnapshot(data))return{roi:calculation};
 const saved=scenarioFinancialSummary(data);
 // The report can explain saved drivers only when the saved trace agrees with
 // the supported interpretation of those inputs. A matching total alone does
 // not establish how an older build allocated its value.
 const signature=drivers=>JSON.stringify(drivers.map(row=>[row?.formulaId,row?.annualValue,row?.counted]));
 const hasDriverTrace=saved.modelVersion!==null&&Array.isArray(data.activeValueDrivers)
  && sameAmount(saved.annualCustomerBenefit,calculation.annualBenefit)
  && signature(data.activeValueDrivers)===signature(calculation.activeValueDrivers)
  && sameAmount(data.throughputSav,calculation.throughputSav);
 const hasOverlapTrace=hasDriverTrace&&Array.isArray(data.overlapAdjustments)
  && data.overlapAdjustments.length===calculation.overlapAdjustments.length
  && calculation.overlapAdjustments.every(expected=>{const actual=data.overlapAdjustments.find(row=>row?.pool===expected.pool);return actual&&actual.countedValue===expected.countedValue&&actual.removedValue===expected.removedValue&&actual.method===expected.method&&Object.keys(expected.candidateValues).every(key=>actual.candidateValues?.[key]===expected.candidateValues[key]);});
 const hasContractTrace=saved.modelVersion!==null&&Array.isArray(data.contractYears)&&data.contractYears.length>0
  && data.contractYears.every((row,i)=>calculation.contractYears[i]&&Object.keys(calculation.contractYears[i]).every(key=>row?.[key]===calculation.contractYears[i][key]))
  && data.contractYears.length===calculation.contractYears.length
  && saved.contractTermMonths===calculation.contractMonths
  && sameAmount(saved.NPV,calculation.totalContractNpv)
  && sameAmount(saved.contractROI,calculation.totalContractRoi)
  && sameAmount(saved.totalContractBenefit,calculation.totalContractBenefit)
  && sameAmount(saved.modeledCustomerInvestment,calculation.totalContractInvestment)
  && sameAmount(saved.netEconomicBenefit,calculation.totalContractNetBenefit);
 return {
  snapshot:{hasDriverTrace,threeYearNpv:saved.threeYearNpv,fiveYearNpv:saved.fiveYearNpv},
  roi:{...calculation,
   annualBenefit:saved.annualCustomerBenefit,year1Benefit:saved.year1Benefit,
   totalContractBenefit:saved.totalContractBenefit,totalContractInvestment:saved.modeledCustomerInvestment,
   totalContractNetBenefit:saved.netEconomicBenefit,totalContractRoi:saved.contractROI,
   totalContractNpv:saved.NPV,contractPayback:saved.paybackMonths,
   contractMonths:saved.contractTermMonths,contractYearCount:saved.contractTermMonths==null?null:Math.ceil(saved.contractTermMonths/12),
   contractYears:hasContractTrace?data.contractYears:[],
   activeValueDrivers:hasDriverTrace?data.activeValueDrivers:[],throughputSav:hasDriverTrace?data.throughputSav:0,
   overlapAdjustments:hasOverlapTrace?data.overlapAdjustments:[],
   npv3:saved.threeYearNpv,npv5:saved.fiveYearNpv,roi:null,payback:saved.paybackMonths
  }
 };
}

module.exports={savedExecutiveEconomics};
