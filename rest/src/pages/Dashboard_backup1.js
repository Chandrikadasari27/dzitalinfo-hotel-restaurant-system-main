import Layout from "../components/Layout";
import CountUp from "react-countup";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, AreaChart, Area, RadialBarChart, RadialBar
} from "recharts";

function Dashboard() {
  const salesData = [
    { month: "Jan", revenue: 4000, users: 2400 },
    { month: "Feb", revenue: 3000, users: 2210 },
    { month: "Mar", revenue: 5000, users: 2290 },
    { month: "Apr", revenue: 4780, users: 2000 },
    { month: "May", revenue: 5890, users: 2181 },
    { month: "Jun", revenue: 4390, users: 2500 },
  ];

  const pieData = [
    { name: "Active Users", value: 400 },
    { name: "Inactive Users", value: 200 },
    { name: "Admins", value: 100 },
  ];

  const stackedData = [
    { month: "Jan", desktop: 2000, mobile: 1200 },
    { month: "Feb", desktop: 2500, mobile: 1400 },
    { month: "Mar", desktop: 2200, mobile: 1800 },
    { month: "Apr", desktop: 2800, mobile: 2000 },
    { month: "May", desktop: 3000, mobile: 2100 },
    { month: "Jun", desktop: 2700, mobile: 1900 },
  ];

  const radialData = [{ name: "Progress", value: 78, fill: "#2563eb" }];
  const COLORS = ["#2563eb", "#f97316", "#10b981"];

  return (
    <Layout>
      <div className="p-6">
        <h1 className="text-3xl font-bold text-white-800 mb-2">Dashboard Overview </h1>
        <p className="text-gray-600 mb-6"></p>

        {/* Stats Cards with CountUp */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <div className="p-6 bg-white shadow rounded-2xl">
            <p className="text-gray-500">Total Users</p>
            <h2 className="text-2xl font-bold text-blue-600">
              <CountUp end={5430} duration={2} separator="," />
            </h2>
          </div>
          <div className="p-6 bg-white shadow rounded-2xl">
            <p className="text-gray-500">Active Sessions</p>
            <h2 className="text-2xl font-bold text-green-600">
              <CountUp end={1230} duration={2} separator="," />
            </h2>
          </div>
          <div className="p-6 bg-white shadow rounded-2xl">
            <p className="text-gray-500">Revenue</p>
            <h2 className="text-2xl font-bold text-orange-500">
              ₹<CountUp end={120000} duration={2} separator="," />
            </h2>
          </div>
          <div className="p-6 bg-white shadow rounded-2xl">
            <p className="text-gray-500">Conversion Rate</p>
            <h2 className="text-2xl font-bold text-purple-600">
              <CountUp end={4.8} duration={2} decimals={1} suffix="%" />
            </h2>
          </div>
        </div>

        {/* Graphs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Line Chart */}
          <div className="p-6 bg-white shadow rounded-2xl">
            <h3 className="text-lg font-semibold mb-4">Revenue & Users</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} isAnimationActive animationDuration={2000} />
                <Line type="monotone" dataKey="users" stroke="#f97316" strokeWidth={2} isAnimationActive animationDuration={2000} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Area Chart */}
          <div className="p-6 bg-white shadow rounded-2xl">
            <h3 className="text-lg font-semibold mb-4">Growth Trend</h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={salesData}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#2563eb" fillOpacity={1} fill="url(#colorRevenue)" isAnimationActive animationDuration={2000} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Stacked Bar Chart */}
          <div className="p-6 bg-white shadow rounded-2xl">
            <h3 className="text-lg font-semibold mb-4">Desktop vs Mobile Users</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={stackedData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="desktop" stackId="a" fill="#2563eb" isAnimationActive animationDuration={2000} />
                <Bar dataKey="mobile" stackId="a" fill="#10b981" isAnimationActive animationDuration={2000} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Radial Progress Chart */}
          <div className="p-6 bg-white shadow rounded-2xl">
            <h3 className="text-lg font-semibold mb-4">Project Completion</h3>
            <ResponsiveContainer width="100%" height={300}>
              <RadialBarChart cx="50%" cy="50%" innerRadius="70%" outerRadius="100%" barSize={20} data={radialData} startAngle={90} endAngle={-270}>
                <RadialBar background dataKey="value" isAnimationActive animationDuration={2000} />
                <Legend iconSize={10} layout="vertical" verticalAlign="middle" />
                <Tooltip />
              </RadialBarChart>
            </ResponsiveContainer>
          </div>

          {/* Pie Chart */}
          <div className="p-6 bg-white shadow rounded-2xl lg:col-span-2">
            <h3 className="text-lg font-semibold mb-4">User Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} fill="#8884d8" dataKey="value" label isAnimationActive animationDuration={2000}>
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default Dashboard;
