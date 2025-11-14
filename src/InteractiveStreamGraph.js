import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
  componentDidUpdate() {
    const chartData = this.props.csvData;

    if (!chartData || chartData.length === 0) {
      return;
    }

    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];

    const colors = {
      "GPT-4": "#e41a1c",
      Gemini: "#377eb8",
      "PaLM-2": "#4daf4a",
      Claude: "#984ea3",
      "LLaMA-3.1": "#ff7f00",
    };

    const svg = d3.select(".svg_parent");
    svg.selectAll("*").remove();

    const svgWidth = 600;
    const svgHeight = 500;

    const margin = { top: 40, right: 150, bottom: 40, left: 50 };
    const width = svgWidth - margin.left - margin.right;
    const height = svgHeight - margin.top - margin.bottom;

    const mainGroup = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const data = chartData.slice().sort((a, b) => a.Date - b.Date);

    const xScale = d3
      .scaleTime()
      .domain(d3.extent(data, (d) => d.Date))
      .range([0, width]);

    const stack = d3
      .stack()
      .keys(llmModels)
      .order(d3.stackOrderNone)
      .offset(d3.stackOffsetWiggle);

    const stackedSeries = stack(data);

    const yMin = d3.min(stackedSeries, (layer) =>
      d3.min(layer, (d) => d[0])
    );
    const yMax = d3.max(stackedSeries, (layer) =>
      d3.max(layer, (d) => d[1])
    );

    const yScale = d3.scaleLinear().domain([yMin, yMax]).range([height, 0]);

    const area = d3
      .area()
      .x((d) => xScale(d.data.Date))
      .y0((d) => yScale(d[0]))
      .y1((d) => yScale(d[1]))
      .curve(d3.curveBasis);

    const xAxis = d3
      .axisBottom(xScale)
      .ticks(data.length)
      .tickFormat(d3.timeFormat("%b"));

    mainGroup
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(xAxis)
      .selectAll("text")
      .style("font-size", "10px")
      .attr("text-anchor", "middle");

    mainGroup.append("g").call(d3.axisLeft(yScale).ticks(5).tickSize(0).tickFormat(() => ""));

    const tooltipId = "stream-tooltip";
    let tooltip = d3.select(`#${tooltipId}`);
    if (tooltip.empty()) {
      tooltip = d3
        .select("body")
        .append("div")
        .attr("id", tooltipId)
        .style("position", "absolute")
        .style("pointer-events", "none")
        .style("background", "white")
        .style("border", "1px solid #ccc")
        .style("border-radius", "4px")
        .style("padding", "8px")
        .style("font", "12px sans-serif")
        .style("opacity", 0)
        .style("box-shadow", "0 2px 6px rgba(0,0,0,0.2)");
    }

    const showTooltip = (modelName, event) => {
      tooltip.html("");

      const miniWidth = 220;
      const miniHeight = 160;
      const miniMargin = { top: 20, right: 10, bottom: 40, left: 35 };
      const innerWidth = miniWidth - miniMargin.left - miniMargin.right;
      const innerHeight = miniHeight - miniMargin.top - miniMargin.bottom;

      const miniSvg = tooltip
        .append("svg")
        .attr("width", miniWidth)
        .attr("height", miniHeight);

      const miniG = miniSvg
        .append("g")
        .attr("transform", `translate(${miniMargin.left},${miniMargin.top})`);

      const xMini = d3
        .scaleBand()
        .domain(data.map((d) => d.Date))
        .range([0, innerWidth])
        .padding(0.1);

      const yMini = d3
        .scaleLinear()
        .domain([
          0,
          d3.max(data, (d) => (d[modelName] != null ? d[modelName] : 0)),
        ])
        .nice()
        .range([innerHeight, 0]);

      miniG
        .selectAll("rect")
        .data(data)
        .enter()
        .append("rect")
        .attr("x", (d) => xMini(d.Date))
        .attr("y", (d) => yMini(d[modelName] || 0))
        .attr("width", xMini.bandwidth())
        .attr("height", (d) => innerHeight - yMini(d[modelName] || 0))
        .attr("fill", colors[modelName]);

      miniG
        .append("g")
        .attr("transform", `translate(0,${innerHeight})`)
        .call(
          d3
            .axisBottom(xMini)
            .tickFormat(d3.timeFormat("%b"))
            .tickSizeOuter(0)
        )
        .selectAll("text")
        .style("font-size", "9px");

      miniG.append("g").call(d3.axisLeft(yMini).ticks(4));

      const [pageX, pageY] = [event.pageX, event.pageY];
      tooltip
        .style("left", pageX + 15 + "px")
        .style("top", pageY - miniHeight / 2 + "px")
        .style("opacity", 1);
    };

    const moveTooltip = (event) => {
      const miniHeight = 160;
      const [pageX, pageY] = [event.pageX, event.pageY];
      tooltip
        .style("left", pageX + 15 + "px")
        .style("top", pageY - miniHeight / 2 + "px");
    };

    const hideTooltip = () => {
      tooltip.style("opacity", 0);
    };

    const layers = mainGroup
      .selectAll(".layer")
      .data(stackedSeries)
      .enter()
      .append("path")
      .attr("class", "layer")
      .attr("d", area)
      .attr("fill", (d) => colors[d.key])
      .attr("opacity", 0.8);

    layers
      .on("mouseover", (event, d) => {
        mainGroup.selectAll(".layer").attr("opacity", 0.3);
        d3.select(event.currentTarget).attr("opacity", 1);
        showTooltip(d.key, event);
      })
      .on("mousemove", (event) => moveTooltip(event))
      .on("mouseout", () => {
        mainGroup.selectAll(".layer").attr("opacity", 0.8);
        hideTooltip();
      });

    const legendGroup = svg
      .append("g")
      .attr(
        "transform",
        `translate(${margin.left + width + 20},${margin.top})`
      );

    const legendItem = legendGroup
      .selectAll(".legend-item")
      .data(llmModels)
      .enter()
      .append("g")
      .attr("class", "legend-item")
      .attr("transform", (d, i) => `translate(0, ${i * 25})`);

    legendItem
      .append("rect")
      .attr("width", 18)
      .attr("height", 18)
      .attr("fill", (d) => colors[d]);

    legendItem
      .append("text")
      .attr("x", 24)
      .attr("y", 9)
      .attr("dy", "0.35em")
      .style("font-size", "12px")
      .text((d) => d);
  }

  render() {
    return (
      <svg
        style={{ width: 600, height: 500 }}
        className="svg_parent"
      ></svg>
    );
  }
}

export default InteractiveStreamGraph;
