# 🚀 Dashboard Builder - Power BI Alternative

A powerful, feature-rich dashboard builder application built with Angular that provides an intuitive drag-and-drop interface for creating professional dashboards. This project offers enterprise-grade functionality similar to Power BI with modern web technologies.

## ✨ Features

### 🎨 **Visual Dashboard Builder**
- **Drag & Drop Interface**: Intuitive grid-based layout system using Angular Gridster2
- **Responsive Grid**: Flexible 12-24 column grid system with unlimited rows
- **Real-time Layout**: Live preview with instant updates during building

### 📊 **Rich Widget Library**
- **Chart Widgets**: Bar, Line, Pie, Donut, Area, Scatter, Heatmap, Gauge
- **Data Widgets**: Tables, KPIs, Progress bars, Filters
- **UI Widgets**: Links, Custom HTML, Text blocks
- **Interactive Elements**: Drill-down, drill-through, cross-filtering

### 🔌 **Data Connectivity**
- **Multiple Data Sources**: REST APIs, WebSockets, Server-Sent Events, Database connections
- **Real-time Updates**: Live data streaming with configurable refresh rates
- **Data Binding**: Advanced data mapping and transformation
- **File Upload**: Support for CSV, Excel, and JSON data imports

### 🤖 **AI-Powered Features**
- **Smart Recommendations**: AI-driven widget and layout suggestions
- **Performance Insights**: Automated dashboard optimization tips
- **Layout Intelligence**: Smart grid arrangement recommendations
- **Data Analysis**: Automated insights and pattern detection

### 🎭 **Advanced Theming**
- **Theme Library**: Pre-built light and dark themes
- **Custom Colors**: Full color customization with color picker
- **Theme Export/Import**: Share and reuse custom themes
- **Responsive Design**: Mobile-first approach with Bootstrap 5

### 📱 **Professional Features**
- **Auto-save**: Automatic dashboard state preservation
- **Template Library**: Pre-built dashboard templates
- **Export Options**: PNG, PDF, and interactive HTML exports
- **Collaboration**: Multi-user editing capabilities

## 🛠️ Technology Stack

- **Frontend**: Angular 15+ with TypeScript
- **UI Framework**: Bootstrap 5.3.7
- **Charts**: ECharts 5.6.0
- **Grid System**: Angular Gridster2
- **Icons**: FontAwesome 7.0.0
- **State Management**: RxJS with BehaviorSubjects
- **Build Tool**: Angular CLI 16

## 🚀 Getting Started

### Prerequisites
- Node.js 16+ 
- Angular CLI 16+
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd dashboard-builder
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm start
   ```

4. **Open your browser**
   Navigate to `http://localhost:4200`

### Build for Production
```bash
npm run build
```

### Run Tests
```bash
npm test
```

## 📁 Project Structure

```
src/
├── app/
│   ├── builder/                 # Dashboard builder components
│   │   ├── components/          # Builder UI components
│   │   │   ├── ai-assistant/    # AI recommendations
│   │   │   ├── data-binding-config/ # Data mapping
│   │   │   ├── data-management/ # Data source management
│   │   │   ├── real-time-data/  # Live data handling
│   │   │   ├── template-library/ # Dashboard templates
│   │   │   └── theme-switcher/  # Theme customization
│   │   ├── services/            # Builder business logic
│   │   ├── shell/               # Main builder interface
│   │   └── widgets/             # Widget components
│   ├── core/                    # Core services
│   │   ├── api.service.ts       # HTTP client wrapper
│   │   ├── data-source.service.ts # Data source management
│   │   ├── real-time-data.service.ts # Live data streaming
│   │   └── widget-data-binding.service.ts # Data binding
│   └── viewer/                  # Dashboard viewer
└── assets/                      # Static assets
```

## �� Configuration

### Data Source Configuration
Configure your data sources in the data management panel:
- **REST APIs**: HTTP endpoints with authentication
- **WebSockets**: Real-time streaming connections
- **Database**: Direct database connections
- **File Uploads**: CSV, Excel, JSON imports

### Theme Customization
- Access theme settings via the palette icon
- Customize colors for all UI elements
- Export/import custom themes
- Reset to default themes

### Widget Properties
Each widget type has configurable properties:
- **Charts**: Colors, labels, axes, legends
- **Tables**: Pagination, sorting, filtering
- **KPIs**: Thresholds, formatting, alerts

## 📊 Widget Types

### Chart Widgets
- **Bar Charts**: Vertical and horizontal bar visualizations
- **Line Charts**: Time series and trend analysis
- **Pie/Donut**: Proportional data representation
- **Area Charts**: Stacked and filled area visualizations
- **Scatter Plots**: Correlation and distribution analysis
- **Heatmaps**: Matrix data visualization
- **Gauges**: Progress and metric indicators

### Data Widgets
- **Tables**: Sortable, filterable data grids
- **KPIs**: Key performance indicators
- **Progress Bars**: Goal tracking and completion
- **Filters**: Interactive data filtering

### Layout Widgets
- **Links**: Navigation and external references
- **Custom HTML**: Embedded content and scripts
- **Text Blocks**: Rich text and markdown support

## 🔌 Data Binding

### Automatic Binding
- Drag and drop data fields to widget properties
- Real-time preview of data changes
- Automatic data type detection

### Advanced Mapping
- Custom field transformations
- Calculated fields and formulas
- Data aggregation and grouping

### Real-time Updates
- Configurable refresh intervals
- WebSocket and SSE support
- Polling fallback options

## 🎯 AI Assistant

### Smart Recommendations
- Widget suggestions based on data types
- Layout optimization tips
- Performance improvement suggestions

### Automated Insights
- Data pattern detection
- Anomaly identification
- Trend analysis

### Layout Intelligence
- Optimal widget placement
- Grid optimization
- Responsive design suggestions

## 🌐 Real-time Features

### Live Data Streaming
- WebSocket connections
- Server-Sent Events
- HTTP polling with configurable intervals

### Connection Management
- Multiple concurrent connections
- Automatic reconnection
- Error handling and retry logic

### Performance Optimization
- Data sampling for large datasets
- Progressive loading
- Memory management

## 🎨 Theming System

### Built-in Themes
- Light and dark variants
- Professional color schemes
- Accessibility-compliant designs

### Custom Themes
- Color picker for all UI elements
- Theme export/import functionality
- CSS variable customization

### Responsive Design
- Mobile-first approach
- Adaptive layouts
- Touch-friendly interfaces

## 📱 Responsive Design

### Grid System
- 12-24 column flexible grid
- Responsive breakpoints
- Mobile-optimized layouts

### Touch Support
- Drag and drop on mobile
- Touch-friendly controls
- Gesture recognition

## 🚀 Performance Features

### Data Optimization
- Smart data sampling
- Lazy loading
- Memory management

### Rendering Optimization
- Virtual scrolling for large datasets
- Canvas-based chart rendering
- Efficient DOM updates

## 🔒 Security Features

### Data Protection
- Secure API connections
- Authentication support
- Data encryption

### Access Control
- User permissions
- Dashboard sharing controls
- Audit logging

## 📈 Roadmap

### Upcoming Features
- [ ] Advanced analytics and ML integration
- [ ] Collaborative editing
- [ ] Advanced export formats
- [ ] Mobile app
- [ ] Enterprise SSO integration

### Planned Improvements
- [ ] Enhanced AI recommendations
- [ ] More chart types
- [ ] Advanced data transformations
- [ ] Performance optimizations

## 🤝 Contributing

We welcome contributions! Please see our contributing guidelines for details.

### Development Setup
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Angular team for the excellent framework
- ECharts for powerful charting capabilities
- Bootstrap team for the UI framework
- FontAwesome for the icon library

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check our documentation
- Join our community discussions

---

**Built with ❤️ using Angular and modern web technologies**
