import { CardEdgeShots } from "./app-shots";
import { CfpbBanks, CfpbProducts, SeasonPipeline, SecFit, SecVariance } from "./exhibits-analysis";
import { PrivacyFlow, SourceOfTruth } from "./exhibits-apps";
import { RifflectFunnel, RifflectStability, ShmsGantt, ShmsRisks } from "./exhibits-plans";
import { MonteCarlo } from "./monte-carlo";

/** The large figures for each case page, in reading order. */
export function CaseExhibits({ id }: { id: string }) {
  switch (id) {
    case "banking-fraud":
      return (
        <>
          <CfpbProducts />
          <CfpbBanks />
        </>
      );
    case "rifflect":
      return (
        <>
          <RifflectFunnel />
          <RifflectStability />
        </>
      );
    case "shms-rollout":
      return (
        <>
          <ShmsGantt />
          <ShmsRisks />
        </>
      );
    case "cardedge":
      return (
        <>
          <CardEdgeShots />
          <MonteCarlo variant="full" />
        </>
      );
    case "ig-wrapped":
      return <PrivacyFlow />;
    case "nfl-salary":
      return <SeasonPipeline />;
    case "portfolio":
      return <SourceOfTruth />;
    case "sec-football":
      return (
        <>
          <SecVariance />
          <SecFit />
        </>
      );
    default:
      return null;
  }
}
