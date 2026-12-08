# 1. build the React app
FROM node:24-alpine AS ui
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. build the Spring Boot jar, including the UI
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app/backend
COPY backend/.mvn .mvn
COPY backend/mvnw backend/pom.xml ./
RUN ./mvnw -B -q dependency:go-offline
COPY backend/src src
COPY --from=ui /app/backend/src/main/resources/static src/main/resources/static
RUN ./mvnw -B -q package -DskipTests

# 3. small runtime image
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/backend/target/*.jar app.jar
# keep the JVM inside a 512 MB free-tier container
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=65 -XX:+UseSerialGC"
USER 1000
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
