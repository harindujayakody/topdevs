export default `
query($login: String!, $from: DateTime!) {
    user(login: $login) { databaseId
        login
        name
        avatarUrl
        bio
        company
        websiteUrl
        location
        followers { totalCount }
        recent: contributionsCollection(from: $from) { hasAnyContributions }
        contributionsCollection {
            totalCommitContributions
            totalPullRequestContributions
            totalIssueContributions
            totalRepositoriesWithContributedCommits
            commitContributionsByRepository(maxRepositories: 100) {
                repository { nameWithOwner }
                contributions { totalCount }
            }
            pullRequestContributionsByRepository(maxRepositories: 100) {
                repository { nameWithOwner }
                contributions { totalCount }
            }
        }
        repositories(
            first: 100
            ownerAffiliations: OWNER
            isFork: false
            privacy: PUBLIC
            orderBy: { field: STARGAZERS, direction: DESC }
        ) {
            totalCount
            nodes {
                stargazerCount
                primaryLanguage { name }
            }
        }
    }
}
`;
