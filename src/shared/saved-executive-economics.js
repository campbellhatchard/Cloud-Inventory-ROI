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
 const hasDriverTrace=Array.isArray(data.activeValueDrivers)
  && sameAmount(saved.annualCustomerBenefit,calculation.annualBenefit)
  && signature(data.activeValueDrivers)===signature(calculation.activeValueDrivers)
  && sameAmount(data.throughputSav,calculation.throughputSav);
 const hasContractTrace=Array.isArray(data.contractYears)&&data.contractYears.length>0
  && JSON.stringify(data.contractYears.map(row=>[row?.months,row?.grossBenefit,row?.investment,row?.netBenefit]))
    ===JSON.stringify(calculation.contractYears.map(row=>[row.months,row.grossBenefit,row.investment,row.netBenefit]))
  && saved.contractTermMonths===calculation.contractMonths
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
   contractYears:hasContractTrace?calculation.contractYears:[],
   activeValueDrivers:hasDriverTrace?calculation.activeValueDrivers:[],throughputSav:hasDriverTrace?calculation.throughputSav:0
  }
 };
}

module.exports={savedExecutiveEconomics};
