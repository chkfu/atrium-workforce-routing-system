from typing import Literal

import matplotlib.pyplot as plt
import pandas as pd
import plotly.express as px
import seaborn as sns


class TestLoadLat:
    #  Section: Constructor

    def __init__(self):
        self.df_master: pd.DataFrame | None = None
        self.df_redis_on: pd.DataFrame = pd.read_json(
            "src/data/load-test/LOAD_TEST_REDIS_true_2026_12_6.json"
        )
        self.df_redis_off: pd.DataFrame = pd.read_json(
            "src/data/load-test/LOAD_TEST_REDIS_false_2026_12_6.json"
        )

    #  Section: Methods

    def class_handler(self):
        self.df_redis_off = self.rename_cols(df=self.df_redis_off, spec="redis_off")
        self.df_redis_on = self.rename_cols(df=self.df_redis_on, spec="redis_on")
        self.df_master = self.merge_tables(
            df_on=self.df_redis_on, df_off=self.df_redis_off
        )
        self.df_master = self.df_master.rename(columns={"key_0": "metrics"})
        #  remarks: restructure dataframe for plots
        df_melt = pd.melt(
            frame=self.df_master,
            id_vars="metrics",
            var_name="loads",
            value_name="value",
        )
        df_lgraph = self.transform_lgraph_df(df=df_melt)
        #  remarks: draw line graph
        self.draw_latency_lgraph(df=df_lgraph)
        self.draw_rps_barchart(df=df_melt)

    def rename_cols(self, df: pd.DataFrame, spec: Literal["redis_on", "redis_off"]):
        if not isinstance(df, pd.DataFrame):
            raise TypeError(
                "[TestLoadLat] requried pd.Dataframe as df to rename columns."
            )
        if not isinstance(spec, str):
            raise TypeError(
                "[TestLoadLat] requried string type as spec to rename columns."
            )
        if spec not in ["redis_on", "redis_off"]:
            raise ValueError(
                "[TestLoadLat] requried to specific spec input as redis_on or redis_off only."
            )
        #  remarks: renaming cols
        for col in df.columns:
            df.rename({col: f"{spec}_{col} "})
        return df

    def merge_tables(self, df_on: pd.DataFrame, df_off: pd.DataFrame):
        #  remarks: error checking
        if not isinstance(df_on, pd.DataFrame):
            raise TypeError(
                "[TestLoadLat] failed to merge the table as redis-on table is not pandas dataframe."
            )
        if not isinstance(df_off, pd.DataFrame):
            raise TypeError(
                "[TestLoadLat] failed to merge the table as redis-off table is not pandas dataframe."
            )
        output = df_on.merge(
            right=df_off,
            how="left",
            left_on=df_on.index,
            right_on=df_off.index,
        ).reset_index(drop=True)
        return output

    def transform_lgraph_df(self, df: pd.DataFrame):
        #  remarks: error checking
        if not isinstance(df, pd.DataFrame):
            raise TypeError(
                "[TestLoadLat] failed to transform dataframe for line graph generation at test-load-latency."
            )
        df_lgraph = df[df["metrics"].isin(["P25", "P50", "P75", "P99"])].copy()
        df_lgraph["metrics"] = df_lgraph["metrics"].str.slice(1).astype(int)
        df_lgraph = df_lgraph[
            df_lgraph["loads"].isin(
                ["true-50", "true-75", "true-100", "false-50", "false-75", "false-100"]
            )
        ]
        df_lgraph = df_lgraph.sort_values(["metrics", "loads", "value"])
        return df_lgraph

    def draw_latency_lgraph(self, df: pd.DataFrame):
        #  remarks: error checking
        if not isinstance(df, pd.DataFrame):
            raise TypeError(
                "[TestLoadLat] failed to generate latency line chart at test-load-latency."
            )
        fig_1 = px.line(df, x="metrics", y="value", color="loads", markers=True)
        fig_1.write_image("src/output/lgraph_test-load_lat.png")

    def draw_rps_barchart(self, df: pd.DataFrame):
        #  remarks: error checking
        if not isinstance(df, pd.DataFrame):
            raise TypeError(
                "[TestLoadLat] failed to generate rps bar chart at test-load-latency."
            )
        # remarks: operation
        df_bchart = df[df["metrics"] == "req_per_sec"].copy()
        ax = sns.barplot(data=df_bchart, x="loads", y="value")
        ax.tick_params(axis="x", rotation=45)
        ax.figure.tight_layout()
        ax.figure.savefig("src/output/bchart_test-load_rps.png")
        plt.close(ax.figure)
