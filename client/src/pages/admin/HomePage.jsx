
import { useEffect } from 'react';

import Message from './Components/Messages/Message';
import Order from './Components/Order/OrderManagement';
import HomeProducts from './Components/Product/HomeProducts';
import HomeDiscount from './Components/Discounts/HomeDiscount';
import Category from './Components/Category/Category';
import DiscountProduct from './Components/DiscountProduct/DiscountProduct';
import ControllerUser from './Components/Users/User';
import Blog from './Components/Blog/Blog';
import DashboardOverview from './DashboardOverview';
import Feedback from './Components/Feedback/Feedback';
import Inventory from './Components/Inventory/Inventory';
function HomePage({ type }) {
    useEffect(() => {
        document.title = 'Trang chủ';
    }, []);

    return (
        <div className="w-full">
            {type === 2 ? (
                <HomeProducts />
            ) : type === 3 ? (
                <HomeDiscount />
            ) : type === 6 ? (
                <Message />
            ) : type === 1 ? (
                <Order />
            ) : type === 7 ? (
                <Category />
            ) : type === 8 ? (
                <DiscountProduct />
            ) : type === 4 ? (
                <ControllerUser />
            ) : type === 0 ? (
                <DashboardOverview />
            ) : type === 5 ? (
                <Blog />
            ) : type === 9 ? (
                <Feedback />
            ) : type === 10 ? (
                <Inventory />
            ) : null}
        </div>
    );
}

export default HomePage;

