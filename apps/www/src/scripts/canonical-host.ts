// ABOUTME: Sends a visitor who arrived on another host of the site (www) to the one address, keeping the page,
// ABOUTME: the query and the place on the page. The canonical link says the same to search engines.
import { OTHER_HOSTS, SITE } from '../catalog/site';

if (OTHER_HOSTS.includes(location.hostname)) {
	location.replace(SITE + location.pathname + location.search + location.hash);
}
