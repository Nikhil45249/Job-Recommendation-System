const API_BASE_URL = 'http://localhost:3000/api';

export async function getAllJobs(){
    try{
        const response = await fetch (`${API_BASE_URL}/jobs`,{
            method:'GET',
            headers:{
                'Content-Type':'application/json',
            },
            credentials:'include'
        });

        if(response.ok==false){
            throw new  Error(`HTTP error! Status:${response.status}`);
        }

        const data = await response.json();
        return data;

    }
    catch(error){
        console.log("Error Fetching Jobs:",error.message);
        throw error;

    }
}