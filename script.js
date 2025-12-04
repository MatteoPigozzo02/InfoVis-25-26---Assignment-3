const parseTime = d3.timeParse("%Y");

// Load the dataset and formatting variables
d3.csv("./health_wide.csv", d => {
  return {
    country: d.Country_Name,
    c_code: d.Country_Code,
    year: +d.Year,
    beds: +d["Hospital beds (per 1,000 people)"], 
    mortality: +d["Mortality rate, under-5 (per 1,000 live births)"],
    population: +d["Population, total"],
    date: parseTime(d.Year),
  }
}).then(data => {
  
  // Remove missing data
  data = data.filter(d =>
    d.beds > 0 && !isNaN(d.beds) &&
    d.mortality > 0 && !isNaN(d.mortality) &&
    d.population > 0 && !isNaN(d.population)
  );

  
  const years = Array.from(new Set(data.map(d => d.year))).sort(d3.ascending);
  console.log("Years:", years);

  const slider = d3.select("#year-slider");
  if (years.length > 0) {
    slider
      .attr("min", d3.min(years))
      .attr("max", d3.max(years))
      .attr("value", d3.max(years)); 
    d3.select("#year-label").text(d3.max(years));
  }

  // Color scale
  const countries = Array.from(new Set(data.map(d => d.country))).sort();
  const colors = d3.scaleOrdinal()
    .domain(countries)
    .range(d3.quantize(d3.interpolateRainbow, countries.length));

  createBubbleChart(data, colors, years);
});


const createBubbleChart = (data, colors, years) => {
  // Set the dimensions and margins of the graph
  const width = 900, height = 400;
  const margins = {top: 10, right: 30, bottom: 50, left: 60};

  const svg = d3.select(".bubble")
    .append("svg")
    .attr("viewBox", [0, 0, width, height]);

  const innerWidth = width - margins.left - margins.right;
  const innerHeight = height - margins.top - margins.bottom;

  const g = svg.append("g")
    .attr("transform", `translate(${margins.left},${margins.top})`);

  // Scale for x-axis and y-axis 
  const x = d3.scaleLinear()
    .domain([0, 16])      // beds per 1,000
    .range([0, innerWidth])
    .nice();

  const y = d3.scaleLinear()
    .domain([0, 300])     // mortality per 1,000
    .range([innerHeight, 0])
    .nice();

  // Scale for bubble radius
  const r = d3.scaleSqrt()
    .domain(d3.extent(data, d => d.population))
    .range([3, 30]);

  const popExtent = d3.extent(data, d => d.population);
  const bedsExtent = d3.extent(data, d => d.beds);
  const popMin = popExtent[0];
  const popMax = popExtent[1];
  const popScale = d3.scaleLog()
    .domain([popMin, popMax])
    .range([0, 100]);
  

  // Create x-axis and y-axis
  const xAxis = d3.axisBottom(x);
  const yAxis = d3.axisLeft(y);

  g.append("g")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(xAxis)
    .append("text")
    .attr("x", innerWidth / 2)
    .attr("y", 40)
    .attr("fill", "currentColor")
    .attr("text-anchor", "middle")
    .text("Hospital beds (per 1,000 people)");

  g.append("g")
    .call(yAxis)
    .append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerHeight / 2)
    .attr("y", -50)
    .attr("fill", "currentColor")
    .attr("text-anchor", "middle")
    .text("Under-5 mortality (per 1,000 live births)");

  // Bubbles group
  const bubbleG = g.append("g")
    .attr("class", "bubbles");

  // Formatters
  const fmtBeds = d3.format(".1f");
  const fmtPop = d3.format(".2s");
  const fmtMort = d3.format(".1f");

  //slider
  const sliderYear = d3.select("#year-slider");
  const sliderMinPop = d3.select("#minpop-slider");
  const sliderMaxPop = d3.select("#maxpop-slider");
  const searchInput = d3.select("#search-input");

  // initial values
  let currentYear = years[0];
  let currentMinPop = popMin;
  let currentMaxPop = popMax;
  let currentMinBeds = bedsExtent[0];
  let searchQuery = "";

  // setup sliders
  sliderYear.attr("min", d3.min(years))
    .attr("max", d3.max(years))
    .attr("step", 1)
    .property("value", currentYear);

  sliderMinPop
    .attr("min", 0)
    .attr("max", 100)
    .attr("step", 1)
    .property("value", popScale(currentMinPop));

  sliderMaxPop
    .attr("min", 0)
    .attr("max", 100)
    .attr("step", 1)
    .property("value", popScale(currentMaxPop));



  // update
  const update = () => {
    console.log("Updating for year:", currentYear,
      " minPop:", currentMinPop,
      " maxPop:", currentMaxPop,
      " minBeds:", currentMinBeds);
    d3.select("#year-label").text(currentYear);
    d3.select("#minpop-label").text(fmtPop(currentMinPop));
    d3.select("#maxpop-label").text(fmtPop(currentMaxPop));
    d3.select("#beds-label").text(fmtBeds(currentMinBeds));
    

    const yearData = data.filter(d =>
      d.year === currentYear &&
      d.population >= currentMinPop &&
      d.population <= currentMaxPop &&
      (searchQuery === "" || d.country.toLowerCase().includes(searchQuery))
    );

    const circles = bubbleG.selectAll("circle").data(yearData, d => d.country);

    // Circle animations
    circles.exit()
      .transition()
      .duration(500)
      .attr("r", 0)
      .remove();

    const circlesEnter = circles.enter()
      .append("circle")
      .attr("cx", d => x(d.beds))
      .attr("cy", d => y(d.mortality))
      .attr("r", 0)
      .attr("fill", d => colors(d.country))
      .attr("fill-opacity", 0.7)

    circlesEnter.append("title")
      .text(d =>
        `${d.country}
        Beds: ${fmtBeds(d.beds)}
        Mortality: ${fmtMort(d.mortality)}
        Population: ${fmtPop(d.population)}`
      );

    const circlesMerged = circlesEnter.merge(circles);
    circlesMerged.transition()
      .duration(500)
      .attr("cx", d => x(d.beds))
      .attr("cy", d => y(d.mortality))
      .attr("r", d => r(d.population)*1.3);
  }
  
  sliderYear.on("input", (e) => {
    currentYear = +e.target.value;
    update();
  });

  sliderMinPop.on("input", (e) => {
    const sliderValue = +e.target.value;   // 0–100
    currentMinPop = popScale.invert(sliderValue);
    update();
  });

  sliderMaxPop.on("input", (e) => {
    const sliderValue = +e.target.value;
    currentMaxPop = popScale.invert(sliderValue);
    update();
  });

  searchInput.on("input", (event) => {
    searchQuery = event.target.value.trim().toLowerCase();
    update();
  });


  update();
};
