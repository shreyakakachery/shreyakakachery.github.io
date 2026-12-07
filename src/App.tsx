import Header from "./components/Header/Header.tsx";
import Home from "./components/Home/Home.tsx";
import InfoContainer from "./components/InfoContainer/InfoContainer.tsx";
import Timeline from "./components/Timeline/Timeline.tsx";
import ProjectCard from "./components/ProjectCard/ProjectCard.tsx";
import Contact from "./components/Contact/Contact.tsx";
import Footer from "./components/Footer/Footer.tsx";
import profileData from "./data/profile.json";
import "./App.scss";

function App() {
  return (
    <div className="app">
      <Header />
      <Home />
      <Timeline />
      <InfoContainer
        id="projects"
        title="Projects"
        dataList={profileData.projects}
        CardComponent={ProjectCard}
      />
      <Contact />
      <Footer />
    </div>
  );
}

export default App;
