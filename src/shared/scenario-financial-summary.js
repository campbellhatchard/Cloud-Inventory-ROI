'use strict';

const present=value=>value!==null&&value!==undefined&&value!=='';
const first=(source,keys)=>{for(const key of keys){if(!present(source?.[key]))continue;const value=Number(source[key]);if(Number.isFinite(value))return value;}return null;};
function isLegacyFinancialSnapshot(data){
 const version=first(data,['modelVersion']);
 if(version>0)return version<28;
 // Untagged saved results are snapshots, not evidence of a particular model.
 // These are result fields, never calculator baseline inputs. Zero counts.
 return first(data,['annualBenefit','annualCustomerBenefit','year1Benefit','npv3','npv5','totalContractBenefit','contractBenefit','totalContractNpv','contractNpv'])!==null;
}

/* Read-time compatibility only. This never recalculates economics and never
   turns a genuinely missing value into zero. */
function scenarioFinancialSummary(data={},context={}){
 let contractTermMonths=first(data,['contractMonths','contractTermMonths','termMonths','contractTerm']);
 if(contractTermMonths===null){const years=first(data,['contractYearCount'])??(Array.isArray(data.contractYears)?null:first(data,['contractYears']));if(years!==null)contractTermMonths=years*12;}
 const legacy=isLegacyFinancialSnapshot(data);
 return Object.freeze({
  historicalSnapshot:legacy,
  currency:String(data.currency||context.currency||'USD').toUpperCase(),
  contractTermMonths,
  annualCustomerBenefit:first(data,['annualBenefit','annualCustomerBenefit']),
  year1Benefit:first(data,['year1Benefit']),
  modeledCustomerInvestment:first(data,['totalContractInvestment','modeledCustomerInvestment']),
  totalContractBenefit:first(data,['totalContractBenefit','contractBenefit']),
  netEconomicBenefit:first(data,legacy?['totalContractNetBenefit','contractNetBenefit','netEconomicBenefit']:['totalContractNetBenefit','contractNetBenefit','netEconomicBenefit','netBenefit']),
  contractROI:first(data,legacy?['totalContractRoi','contractROI']:['totalContractRoi','contractROI','roi']),
  NPV:first(data,['totalContractNpv','contractNpv']),
  threeYearNpv:first(data,['npv3']),
  fiveYearNpv:first(data,['npv5']),
  paybackMonths:first(data,legacy?['contractPayback']:['contractPayback','paybackFromSigning','payback']),
  annualSubscription:first(data,['invest','annualSubscription']),
  oneTimeCosts:first(data,['otc','oneTimeCosts']),
  revenue:first(data,['revenue']),
  users:first(data,['users','userCount']),
  modelVersion:first(data,['modelVersion'])>0?first(data,['modelVersion']):null,
  scenarioVersion:present(context.scenarioVersion)?Number(context.scenarioVersion):null
 });
}

module.exports={scenarioFinancialSummary,isLegacyFinancialSnapshot};
